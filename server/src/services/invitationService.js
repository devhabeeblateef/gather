const crypto=require("crypto");
const {pool}=require("../config/db");
const AppError=require("../utils/AppError");

async function createInvitation(eventId, data={}) {
    if (!Number.isInteger(Number(eventId)) || Number(eventId)<=0) {
        throw new AppError("Invalid event ID",400);
    }
    const [events]=await pool.execute(
        "SELECT id,status FROM events WHERE id=? AND status!='deleted' LIMIT 1",
        [eventId]
    );
    if(!events[0]) throw new AppError("Event not found",404);

    const raw=crypto.randomBytes(32).toString("hex");
    const hash=crypto.createHash("sha256").update(raw).digest("hex");
    const days=Math.min(365,Math.max(1,Number(data.days)||7));
    const expires=new Date(Date.now()+days*24*60*60*1000);
    const email=typeof data.email==="string"&&data.email.trim()
        ? data.email.trim().toLowerCase()
        : `share-link-${crypto.randomBytes(8).toString("hex")}@gather.invalid`;
    if(typeof data.email==="string"&&data.email.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
        throw new AppError("Please provide a valid recipient email",400);
    }
    if(data.intendedIdentityId!==undefined&&data.intendedIdentityId!==null){
        if(!Number.isInteger(Number(data.intendedIdentityId))||Number(data.intendedIdentityId)<=0){
            throw new AppError("Invalid intended identity",400);
        }
    }
    await pool.execute(
      `INSERT INTO invitations(event_id,intended_identity_id,recipient_email,recipient_phone,token_hash,expires_at)
       VALUES (?,?,?,?,?,?)`,
      [eventId,data.intendedIdentityId||null,email,data.phone||null,hash,expires]
    );
    return {token:raw,expiresAt:expires};
}

async function listInvitations(eventId) {
    const [rows]=await pool.execute(
      `SELECT id,recipient_email AS recipientEmail,recipient_phone AS recipientPhone,status,
              expires_at AS expiresAt,created_at AS createdAt
       FROM invitations WHERE event_id=? ORDER BY created_at DESC`,[eventId]);
    return rows;
}

async function validateInvitation(eventId,token) {
    if(!token) throw new AppError("Invitation token is required",400);
    const hash=crypto.createHash("sha256").update(token).digest("hex");
    const [rows]=await pool.execute(
      `SELECT i.status,i.expires_at AS expiresAt,e.title,e.visibility,e.event_type AS eventType,
              e.starts_at AS startsAt,e.ends_at AS endsAt,e.location,e.meeting_url AS meetingUrl
       FROM invitations i JOIN events e ON e.id=i.event_id
       WHERE i.event_id=? AND i.token_hash=? LIMIT 1`,[eventId,hash]);
    if(!rows[0]||rows[0].status!=="pending"||new Date(rows[0].expiresAt)<=new Date())
      throw new AppError("Invitation is invalid, expired or revoked",404);
    return rows[0];
}

async function revokeInvitation(eventId,invitId) {
    await pool.execute(
      `UPDATE invitations SET status='revoked',revoked_at=CURRENT_TIMESTAMP
       WHERE id=? AND event_id=? AND status='pending'`,[invitId,eventId]);
}

module.exports={createInvitation,listInvitations,validateInvitation,revokeInvitation};
