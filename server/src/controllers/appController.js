const AppError = require("../utils/AppError");
const profile = require("../services/profileService");
const participation = require("../services/participationService");
const guest=require("../services/guestService");
const {pool}=require("../config/db");

async function canViewEvent(req,eventId){
    const [events]=await pool.execute(
        "SELECT id,visibility,status FROM events WHERE id=? AND status!='deleted' LIMIT 1",
        [eventId]
    );
    if(!events[0]) throw new AppError("Event not found",404);
    if(events[0].visibility==="public" && events[0].status!=="draft") return;
    if(req.user){
        const [rows]=await pool.execute(
            `SELECT 1 AS allowed FROM events e
             WHERE e.id=? AND e.owner_identity_id=?
             UNION
             SELECT 1 AS allowed FROM event_staff s
             WHERE s.event_id=? AND s.identity_id=?`,
            [eventId,req.user.identityId,eventId,req.user.identityId]
        );
        if(rows.length) return;
        const [participationRows]=await pool.execute(
            `SELECT id FROM participations
             WHERE event_id=? AND identity_id=? AND status IN ('confirmed','waitlisted') LIMIT 1`,
            [eventId,req.user.identityId]
        );
        if(participationRows.length) return;
    }
    const rawGuest=req.cookies?.guestSession||req.headers["x-guest-session"];
    if(rawGuest){
        try{
            const guestIdentity=await guest.verifyGuestToken(rawGuest);
            const [guestRows]=await pool.execute(
                `SELECT id FROM participations
                 WHERE event_id=? AND identity_id=? AND status IN ('confirmed','waitlisted') LIMIT 1`,
                [eventId,guestIdentity.identityId]
            );
            if(guestRows.length) return;
        }catch(error){}
    }
    throw new AppError("This event is private",403);
}

async function getMe(req,res) {
    const me = await profile.getMe(req.user.identityId);
    res.json({success:true,user:{...me,accountId:req.user.accountId}});
}
async function updateProfile(req,res) {
    if (!req.body || typeof req.body !== "object") throw new AppError("Request body must be an object",400);
    const result=await profile.updateProfile(req.user.identityId,req.body);
    res.json({success:true,message:"Profile updated",profile:result});
}
async function joinEvent(req,res) {
    const eventId=Number(req.params.eventId);
    if (!Number.isInteger(eventId)||eventId<=0) throw new AppError("Invalid event ID",400);
    const result=await participation.joinEvent(eventId,req.user.identityId,{invitationToken:req.body?.invitationToken});
    res.status(200).json({success:true,status:result.status,capacity:result.capacity});
}
async function leaveEvent(req,res) {
    const eventId=Number(req.params.eventId);
    if (!Number.isInteger(eventId)||eventId<=0) throw new AppError("Invalid event ID",400);
    await participation.leaveEvent(eventId,req.user.identityId);
    res.json({success:true,message:"You left the event"});
}
async function getParticipants(req,res) {
    const eventId=Number(req.params.eventId);
    if (!Number.isInteger(eventId)||eventId<=0) throw new AppError("Invalid event ID",400);
    await canViewEvent(req,eventId);
    const result=await participation.getParticipants(eventId,req.query);
    res.json({success:true,...result});
}

async function getSkills(req,res){res.json({success:true,skills:await profile.getSkills(req.user.identityId)});}
async function setSkills(req,res){res.json({success:true,skills:await profile.setSkills(req.user.identityId,req.body?.skills)});}
async function getSocialLinks(req,res){res.json({success:true,socialLinks:await profile.getSocialLinks(req.user.identityId)});}
async function setSocialLinks(req,res){res.json({success:true,socialLinks:await profile.setSocialLinks(req.user.identityId,req.body?.socialLinks)});}
async function getEventProfile(req,res){res.json({success:true,profile:await profile.getEventProfile(req.user.identityId,Number(req.params.eventId))});}
async function setEventProfile(req,res){res.json({success:true,profile:await profile.setEventProfile(req.user.identityId,Number(req.params.eventId),req.body||{})});}
async function getAttendeeProfile(req,res){
    await canViewEvent(req,Number(req.params.eventId));
    res.json({success:true,profile:await profile.getAttendeeProfile(
        Number(req.params.eventId),Number(req.params.identityId)
    )});
}

async function getParticipationStatus(req,res){
    const eventId=Number(req.params.eventId);
    res.json({success:true,participation:await participation.getParticipationStatus(eventId,req.user.identityId)});
}

async function getWaitlist(req,res){
    res.json({success:true,waitlist:await participation.getWaitlist(Number(req.params.eventId))});
}

module.exports={getMe,updateProfile,joinEvent,leaveEvent,getParticipants,getSkills,setSkills,getSocialLinks,setSocialLinks,getEventProfile,setEventProfile,getAttendeeProfile,getParticipationStatus,getWaitlist};
