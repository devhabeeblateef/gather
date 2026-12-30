const {pool} = require("../config/db");
const AppError = require("../utils/AppError");
const crypto = require("crypto");

async function renumberWaitlist(connection, eventId) {
    const [rows] = await connection.execute(
        `SELECT id FROM participations
         WHERE event_id=? AND status='waitlisted'
         ORDER BY waitlist_position ASC, joined_at ASC, id ASC
         FOR UPDATE`,
        [eventId]
    );
    if (!rows.length) return;

    const [maximum] = await connection.execute(
        `SELECT COALESCE(MAX(waitlist_position),0) AS maxPosition
         FROM participations WHERE event_id=?`,
        [eventId]
    );
    let temporaryPosition = Math.max(1000000000, Number(maximum[0].maxPosition)) + 1;
    for (const row of rows) {
        await connection.execute(
            `UPDATE participations SET waitlist_position=?,
             updated_at=CURRENT_TIMESTAMP WHERE id=?`,
            [temporaryPosition++, row.id]
        );
    }
    temporaryPosition = 1;
    for (const row of rows) {
        await connection.execute(
            `UPDATE participations SET waitlist_position=?,
             updated_at=CURRENT_TIMESTAMP WHERE id=?`,
            [temporaryPosition++, row.id]
        );
    }
}

async function getNextWaitlistPosition(connection, eventId) {
    await renumberWaitlist(connection, eventId);
    const [maximum] = await connection.execute(
        `SELECT COALESCE(MAX(waitlist_position),0) AS maxPosition
         FROM participations WHERE event_id=? AND status='waitlisted'`,
        [eventId]
    );
    return Number(maximum[0].maxPosition) + 1;
}

async function joinEvent(eventId, identityId, options = {}) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [events] = await connection.execute(
            `SELECT * FROM events WHERE id=? AND status!='deleted' FOR UPDATE`,
            [eventId]
        );
        const event = events[0];
        if (!event) throw new AppError("Event not found",404);
        if (event.visibility === "private" && !options.invitationToken) {
            throw new AppError("This event requires an invitation",403);
        }
        if (event.visibility === "private") {
            const tokenHash = crypto.createHash("sha256").update(options.invitationToken).digest("hex");
            const [invitations] = await connection.execute(
                `SELECT id FROM invitations WHERE event_id=? AND token_hash=? AND status='pending'
                 AND expires_at>CURRENT_TIMESTAMP LIMIT 1`, [eventId,tokenHash]
            );
            if (!invitations.length) throw new AppError("Invitation is invalid or expired",403);
        }

        const [existing] = await connection.execute(
            `SELECT id,status,waitlist_position FROM participations
             WHERE event_id=? AND identity_id=? FOR UPDATE`,
            [eventId,identityId]
        );
        if (existing[0]?.status === "confirmed") throw new AppError("You have already joined this event",409);
        if (existing[0]?.status === "waitlisted") throw new AppError("You are already on the waitlist",409);

        const [counts] = await connection.execute(
            `SELECT COUNT(DISTINCT identity_id) AS occupied
             FROM (
               SELECT owner_identity_id AS identity_id FROM events WHERE id=?
               UNION ALL
               SELECT identity_id FROM event_staff WHERE event_id=?
               UNION ALL
               SELECT identity_id FROM participations WHERE event_id=? AND status='confirmed'
             ) occupied_identities`,
            [eventId,eventId,eventId]
        );
        const counted = Number(counts[0].occupied);
        let status = counted < event.capacity ? "confirmed" : "waitlisted";

        if (existing[0]) {
            let position = null;
            if (status === "waitlisted") {
                position = await getNextWaitlistPosition(connection, eventId);
            }
            await connection.execute(
                `UPDATE participations SET status=?, waitlist_position=?, joined_at=CURRENT_TIMESTAMP,
                 left_at=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=?`,
                [status,position,existing[0].id]
            );
        } else {
            let position = null;
            if (status === "waitlisted") {
                position = await getNextWaitlistPosition(connection, eventId);
            }
            await connection.execute(
                `INSERT INTO participations(event_id,identity_id,status,waitlist_position)
                 VALUES (?,?,?,?)`, [eventId,identityId,status,position]
            );
        }
        await connection.commit();
        return {status, capacity: event.capacity};
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally { connection.release(); }
}

async function leaveEvent(eventId, identityId) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        await connection.execute(`SELECT id FROM events WHERE id=? FOR UPDATE`,[eventId]);
        const [rows] = await connection.execute(
            `SELECT id,status FROM participations WHERE event_id=? AND identity_id=? FOR UPDATE`,
            [eventId,identityId]
        );
        if (!rows.length) throw new AppError("Participation not found",404);
        await connection.execute(
            `UPDATE participations SET status='left',waitlist_position=NULL,left_at=CURRENT_TIMESTAMP,
             updated_at=CURRENT_TIMESTAMP WHERE id=?`, [rows[0].id]
        );
        if (rows[0].status === "waitlisted") {
            await connection.execute(
                `UPDATE waitlist_offers
                 SET status='cancelled', responded_at=CURRENT_TIMESTAMP
                 WHERE participation_id=? AND status='pending'`,
                [rows[0].id]
            );
            await renumberWaitlist(connection, eventId);
        }

        const [eventRows] = await connection.execute(`SELECT * FROM events WHERE id=?`,[eventId]);
        const event = eventRows[0];
        const [countRows] = await connection.execute(
            `SELECT COUNT(DISTINCT identity_id) AS occupied
             FROM (
               SELECT owner_identity_id AS identity_id FROM events WHERE id=?
               UNION ALL
               SELECT identity_id FROM event_staff WHERE event_id=?
               UNION ALL
               SELECT identity_id FROM participations WHERE event_id=? AND status='confirmed'
             ) occupied_identities`,
            [eventId,eventId,eventId]
        );
        let occupied = Number(countRows[0].occupied);
        if (occupied < event.capacity) {
            const [next] = await connection.execute(
                `SELECT id FROM participations WHERE event_id=? AND status='waitlisted'
                 ORDER BY waitlist_position ASC, joined_at ASC LIMIT 1 FOR UPDATE`,
                [eventId]
            );
            if (next[0]) {
                await connection.execute(
                    `UPDATE waitlist_offers
                     SET status='cancelled', responded_at=CURRENT_TIMESTAMP
                     WHERE participation_id=? AND status='pending'`,
                    [next[0].id]
                );
                await connection.execute(
                    `UPDATE participations SET status='confirmed',waitlist_position=NULL,
                     updated_at=CURRENT_TIMESTAMP WHERE id=?`, [next[0].id]
                );
                await renumberWaitlist(connection, eventId);
            }
        }
        await connection.commit();
        return {left:true};
    } catch(error) { await connection.rollback(); throw error; }
    finally { connection.release(); }
}

async function createWaitlistOffer(eventId, participationId, expiresAt) {
    if (!Number.isInteger(Number(eventId)) || Number(eventId)<=0) {
        throw new AppError("Invalid event ID",400);
    }
    if (!Number.isInteger(Number(participationId)) || Number(participationId)<=0) {
        throw new AppError("Invalid participation ID",400);
    }
    const expires = expiresAt ? new Date(expiresAt) : new Date(Date.now()+24*60*60*1000);
    if (Number.isNaN(expires.getTime())) throw new AppError("Invalid offer expiration",400);

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [participations] = await connection.execute(
            `SELECT id,status FROM participations WHERE id=? AND event_id=? FOR UPDATE`,
            [participationId,eventId]
        );
        if (!participations[0]) throw new AppError("Participation not found",404);
        if (participations[0].status !== "waitlisted") {
            throw new AppError("Only waitlisted participants can receive waitlist offers",409);
        }
        const [existing] = await connection.execute(
            `SELECT id FROM waitlist_offers
             WHERE participation_id=? AND status='pending' LIMIT 1`,
            [participationId]
        );
        if (existing[0]) {
            await connection.commit();
            return {offerId:existing[0].id,alreadyExists:true};
        }
        const [result] = await connection.execute(
            `INSERT INTO waitlist_offers
             (participation_id,status,offered_at,expires_at,responded_at)
             VALUES (?, 'pending', CURRENT_TIMESTAMP, ?, NULL)`,
            [participationId,expires]
        );
        await connection.commit();
        return {offerId:result.insertId,alreadyExists:false};
    } catch(error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function getParticipants(eventId, query = {}) {
    const page = Math.max(1, Number(query.page)||1);
    const limit = Math.min(50, Math.max(1, Number(query.limit)||20));
    const offset = (page-1)*limit;
    const search = (query.search||"").trim();
    let sql = `SELECT p.identity_id AS identityId,p.status,
                      COALESCE(pp.display_name,pr.display_name) AS displayName,
                      COALESCE(pp.occupation,pr.occupation) AS occupation,
                      COALESCE(pp.bio,pr.bio) AS bio
               FROM participations p
               LEFT JOIN participation_profiles pp ON pp.participation_id=p.id
               LEFT JOIN profiles pr ON pr.identity_id=p.identity_id
               WHERE p.event_id=? AND p.status='confirmed'`;
    const params = [eventId];
    if (search) {
        sql += ` AND (
            COALESCE(pp.display_name,pr.display_name) LIKE ?
            OR COALESCE(pp.occupation,pr.occupation) LIKE ?
            OR EXISTS (
                SELECT 1 FROM participation_skills ps
                JOIN skills s ON s.id=ps.skill_id
                WHERE ps.participation_id=p.id AND s.name LIKE ?
            )
            OR EXISTS (
                SELECT 1 FROM profile_skills gps
                JOIN skills gs ON gs.id=gps.skill_id
                JOIN profiles gp ON gp.id=gps.profile_id
                LEFT JOIN participation_skill_overrides gso
                  ON gso.profile_skill_id=gps.id AND gso.participation_id=p.id
                WHERE gp.identity_id=p.identity_id
                  AND COALESCE(gso.is_visible,TRUE)=TRUE
                  AND gs.name LIKE ?
            )
        )`;
        params.push(`%${search}%`,`%${search}%`,`%${search}%`,`%${search}%`);
    }
    sql += ` LIMIT ? OFFSET ?`; params.push(limit,offset);
    const [rows] = await pool.execute(sql,params);
    return {participants:rows,page,limit};
}

async function getParticipationStatus(eventId,identityId) {
    const [rows]=await pool.execute(
        `SELECT status,waitlist_position AS waitlistPosition,joined_at AS joinedAt
         FROM participations WHERE event_id=? AND identity_id=? LIMIT 1`,
        [eventId,identityId]
    );
    return rows[0]||null;
}

async function getWaitlist(eventId) {
    const [rows]=await pool.execute(
        `SELECT p.id AS participationId,p.identity_id AS identityId,
                p.waitlist_position AS waitlistPosition,p.joined_at AS joinedAt,
                COALESCE(pp.display_name,pr.display_name) AS displayName
         FROM participations p
         LEFT JOIN participation_profiles pp ON pp.participation_id=p.id
         LEFT JOIN profiles pr ON pr.identity_id=p.identity_id
         WHERE p.event_id=? AND p.status='waitlisted'
         ORDER BY p.waitlist_position ASC,p.joined_at ASC,p.id ASC`,
        [eventId]
    );
    return rows;
}

module.exports={joinEvent,leaveEvent,getParticipants,getParticipationStatus,getWaitlist,createWaitlistOffer,renumberWaitlist};
