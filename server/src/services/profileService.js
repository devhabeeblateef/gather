const {pool} = require("../config/db");
const AppError = require("../utils/AppError");

async function getMe(identityId) {
    const [rows] = await pool.execute(
        `SELECT i.id AS identityId, p.display_name AS displayName,
                p.occupation, p.bio, p.location, p.avatar_url AS avatarUrl
         FROM identities i
         LEFT JOIN profiles p ON p.identity_id=i.id
         WHERE i.id=? LIMIT 1`,
        [identityId]
    );
    if (!rows[0]) throw new AppError("Profile not found", 404);
    return rows[0];
}

async function updateProfile(identityId, data) {
    const fields = ["displayName","occupation","bio","location","avatarUrl"];
    const allowed = fields.filter((key) => Object.hasOwn(data,key));
    if (!allowed.length) throw new AppError("Please provide at least one profile field", 400);
    if(Object.hasOwn(data,"avatarUrl") && data.avatarUrl!==null &&
       (typeof data.avatarUrl!=="string"||data.avatarUrl.length>500)){
        throw new AppError("Avatar URL must be 500 characters or fewer",400);
    }
    const columnMap = {displayName:"display_name",occupation:"occupation",bio:"bio",location:"location",avatarUrl:"avatar_url"};
    const set = allowed.map((key) => `${columnMap[key]}=?`).join(",");
    const values = allowed.map((key) => data[key] ?? null);
    values.push(identityId);
    await pool.execute(`UPDATE profiles SET ${set}, updated_at=CURRENT_TIMESTAMP WHERE identity_id=?`, values);
    return getMe(identityId);
}

async function getSkills(identityId) {
    const [rows]=await pool.execute(
        `SELECT ps.id AS profileSkillId,s.id AS skillId,s.name
         FROM profiles p
         JOIN profile_skills ps ON ps.profile_id=p.id
         JOIN skills s ON s.id=ps.skill_id
         WHERE p.identity_id=? ORDER BY s.name`,
        [identityId]
    );
    return rows;
}

async function setSkills(identityId, names) {
    if(!Array.isArray(names)) throw new AppError("Skills must be an array",400);
    const connection=await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [profiles]=await connection.execute("SELECT id FROM profiles WHERE identity_id=? LIMIT 1",[identityId]);
        if(!profiles[0]) throw new AppError("Profile not found",404);
        await connection.execute("DELETE FROM profile_skills WHERE profile_id=?",[profiles[0].id]);
        for(const name of names.slice(0,30)){
            if(typeof name!=="string"||!name.trim()) continue;
            await connection.execute(
                "INSERT INTO skills(name) VALUES (?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)",
                [name.trim().slice(0,100)]
            );
            const [skill]=await connection.execute("SELECT id FROM skills WHERE name=? LIMIT 1",[name.trim().slice(0,100)]);
            await connection.execute(
                "INSERT IGNORE INTO profile_skills(profile_id,skill_id) VALUES (?,?)",
                [profiles[0].id,skill[0].id]
            );
        }
        await connection.commit();
        return getSkills(identityId);
    } catch(error){await connection.rollback();throw error;} finally{connection.release();}
}

async function getSocialLinks(identityId) {
    const [rows]=await pool.execute(
        `SELECT sl.id,sl.platform,sl.url
         FROM profiles p JOIN profile_social_links sl ON sl.profile_id=p.id
         WHERE p.identity_id=? ORDER BY sl.id`,
        [identityId]
    );
    return rows;
}

async function setSocialLinks(identityId, links) {
    if(!Array.isArray(links)) throw new AppError("Social links must be an array",400);
    const connection=await pool.getConnection();
    try{
        await connection.beginTransaction();
        const [profiles]=await connection.execute("SELECT id FROM profiles WHERE identity_id=? LIMIT 1",[identityId]);
        if(!profiles[0]) throw new AppError("Profile not found",404);
        await connection.execute("DELETE FROM profile_social_links WHERE profile_id=?",[profiles[0].id]);
        for(const link of links.slice(0,10)){
            if(!link||typeof link.platform!=="string"||typeof link.url!=="string") continue;
            let parsed;
            try{parsed=new URL(link.url);}catch(error){throw new AppError("A social link URL is invalid",400);}
            if(!["http:","https:"].includes(parsed.protocol)) throw new AppError("Social links must use HTTP or HTTPS",400);
            await connection.execute(
                "INSERT INTO profile_social_links(profile_id,platform,url) VALUES (?,?,?)",
                [profiles[0].id,link.platform.trim().slice(0,50),parsed.toString().slice(0,500)]
            );
        }
        await connection.commit();
        return getSocialLinks(identityId);
    }catch(error){await connection.rollback();throw error;}finally{connection.release();}
}

async function getEventProfile(identityId,eventId) {
    const [participations]=await pool.execute(
        "SELECT id FROM participations WHERE event_id=? AND identity_id=? LIMIT 1",
        [eventId,identityId]
    );
    if(!participations[0]) throw new AppError("Participation not found",404);
    const participationId=participations[0].id;
    const [profileRows]=await pool.execute(
        `SELECT pp.display_name AS displayName,pp.occupation,pp.bio,pp.location,pp.avatar_url AS avatarUrl,
                p.display_name AS globalDisplayName,p.occupation AS globalOccupation,p.bio AS globalBio,
                p.location AS globalLocation,p.avatar_url AS globalAvatarUrl
         FROM participations x
         LEFT JOIN participation_profiles pp ON pp.participation_id=x.id
         JOIN profiles p ON p.identity_id=x.identity_id
         WHERE x.id=? LIMIT 1`,
        [participationId]
    );
    const [skills]=await pool.execute(
        `SELECT ps.id AS profileSkillId,s.id AS skillId,s.name,so.is_visible AS isVisible
         FROM profile_skills ps
         JOIN skills s ON s.id=ps.skill_id
         JOIN profiles p ON p.id=ps.profile_id
         LEFT JOIN participation_skill_overrides so ON so.profile_skill_id=ps.id AND so.participation_id=?
         WHERE p.identity_id=? ORDER BY s.name`,
        [participationId,identityId]
    );
    const [socialLinks]=await pool.execute(
        `SELECT sl.id,sl.platform,sl.url,so.is_visible AS isVisible
         FROM profile_social_links sl
         JOIN profiles p ON p.id=sl.profile_id
         LEFT JOIN participation_social_link_overrides so ON so.profile_social_link_id=sl.id AND so.participation_id=?
         WHERE p.identity_id=? ORDER BY sl.id`,
        [participationId,identityId]
    );
    return {profile:profileRows[0]||null,skills,socialLinks};
}

async function setEventProfile(identityId,eventId,data) {
    const [participations]=await pool.execute(
        "SELECT id FROM participations WHERE event_id=? AND identity_id=? LIMIT 1",
        [eventId,identityId]
    );
    if(!participations[0]) throw new AppError("Participation not found",404);
    const participationId=participations[0].id;
    if(Object.hasOwn(data,"profile")){
        const p=data.profile||{};
        const profileColumns = [
            ["displayName",100],
            ["occupation",150],
            ["bio",65535],
            ["location",150],
            ["avatarUrl",500]
        ];
        const normalized={}
        for(const [key,limit] of profileColumns){
            if(!Object.hasOwn(p,key)) continue;
            const value=p[key];
            if(value!==null && (typeof value!=="string"||value.length>limit)){
                throw new AppError(`Event profile ${key} is invalid`,400);
            }
            normalized[key]=value;
        }
        const [existingProfiles]=await pool.execute(
            `SELECT display_name,occupation,bio,location,avatar_url
             FROM participation_profiles WHERE participation_id=? LIMIT 1`,
            [participationId]
        );
        const existing=existingProfiles[0]||{};
        const displayName=Object.hasOwn(p,"displayName") ? normalized.displayName : existing.display_name;
        const occupation=Object.hasOwn(p,"occupation") ? normalized.occupation : existing.occupation;
        const bio=Object.hasOwn(p,"bio") ? normalized.bio : existing.bio;
        const location=Object.hasOwn(p,"location") ? normalized.location : existing.location;
        const avatarUrl=Object.hasOwn(p,"avatarUrl") ? normalized.avatarUrl : existing.avatar_url;
        await pool.execute(
            `INSERT INTO participation_profiles(participation_id,display_name,occupation,bio,location,avatar_url)
             VALUES (?,?,?,?,?,?)
             ON DUPLICATE KEY UPDATE display_name=VALUES(display_name),occupation=VALUES(occupation),
             bio=VALUES(bio),location=VALUES(location),avatar_url=VALUES(avatar_url),updated_at=CURRENT_TIMESTAMP`,
            [participationId,displayName??null,occupation??null,bio??null,location??null,avatarUrl??null]
        );
    }
    if(Array.isArray(data.hiddenSkillIds)){
        await pool.execute("DELETE FROM participation_skill_overrides WHERE participation_id=?",[participationId]);
        for(const id of data.hiddenSkillIds){
            const [ps]=await pool.execute(
                `SELECT ps.id FROM profile_skills ps JOIN profiles p ON p.id=ps.profile_id
                 WHERE ps.id=? AND p.identity_id=? LIMIT 1`,
                [Number(id),identityId]
            );
            if(ps[0]) await pool.execute(
                "INSERT INTO participation_skill_overrides(participation_id,profile_skill_id,is_visible) VALUES (?,?,false)",
                [participationId,ps[0].id]
            );
        }
    }
    if(Array.isArray(data.hiddenSocialLinkIds)){
        await pool.execute("DELETE FROM participation_social_link_overrides WHERE participation_id=?",[participationId]);
        for(const id of data.hiddenSocialLinkIds){
            const [sl]=await pool.execute(
                `SELECT sl.id FROM profile_social_links sl JOIN profiles p ON p.id=sl.profile_id
                 WHERE sl.id=? AND p.identity_id=? LIMIT 1`,
                [Number(id),identityId]
            );
            if(sl[0]) await pool.execute(
                "INSERT INTO participation_social_link_overrides(participation_id,profile_social_link_id,is_visible) VALUES (?,?,false)",
                [participationId,sl[0].id]
            );
        }
    }
    return getEventProfile(identityId,eventId);
}

async function getAttendeeProfile(eventId,identityId) {
    const [participations]=await pool.execute(
        "SELECT id FROM participations WHERE event_id=? AND identity_id=? AND status='confirmed' LIMIT 1",
        [eventId,identityId]
    );
    if(!participations[0]) throw new AppError("Participant not found",404);
    const participationId=participations[0].id;
    const [base]=await pool.execute(
        `SELECT COALESCE(pp.display_name,p.display_name) AS displayName,
                COALESCE(pp.occupation,p.occupation) AS occupation,
                COALESCE(pp.bio,p.bio) AS bio,
                COALESCE(pp.location,p.location) AS location,
                COALESCE(pp.avatar_url,p.avatar_url) AS avatarUrl
         FROM profiles p
         LEFT JOIN participations x ON x.identity_id=p.identity_id AND x.id=?
         LEFT JOIN participation_profiles pp ON pp.participation_id=x.id
         WHERE p.identity_id=? LIMIT 1`,
        [participationId,identityId]
    );
    const [skills]=await pool.execute(
        `SELECT s.id,s.name FROM skills s
         JOIN (
           SELECT skill_id,participation_id FROM participation_skills
           UNION ALL
           SELECT ps.skill_id,? AS participation_id
           FROM profile_skills ps
           JOIN profiles p ON p.id=ps.profile_id
           JOIN participations x ON x.id=?
           LEFT JOIN participation_skill_overrides so ON so.profile_skill_id=ps.id AND so.participation_id=?
           WHERE p.identity_id=? AND COALESCE(so.is_visible,TRUE)=TRUE
         ) visible ON visible.skill_id=s.id AND visible.participation_id=?
         GROUP BY s.id,s.name ORDER BY s.name`,
        [participationId,participationId,participationId,identityId,participationId]
    );
    const [socialLinks]=await pool.execute(
        `SELECT sl.id,sl.platform,sl.url FROM profile_social_links sl
         JOIN profiles p ON p.id=sl.profile_id
         LEFT JOIN participation_social_link_overrides so ON so.profile_social_link_id=sl.id AND so.participation_id=?
         LEFT JOIN (
           SELECT participation_id,platform,url FROM participation_social_links WHERE participation_id=?
         ) extra ON extra.participation_id=?
         WHERE (p.identity_id=? AND COALESCE(so.is_visible,TRUE)=TRUE)
            OR extra.participation_id IS NOT NULL
         GROUP BY sl.id,sl.platform,sl.url
         UNION
         SELECT NULL AS id,platform,url FROM participation_social_links WHERE participation_id=?`,
        [participationId,participationId,participationId,identityId,participationId]
    );
    return {profile:base[0]||null,skills,socialLinks};
}

module.exports = {getMe, updateProfile, getSkills, setSkills, getSocialLinks, setSocialLinks, getEventProfile,setEventProfile,getAttendeeProfile};
