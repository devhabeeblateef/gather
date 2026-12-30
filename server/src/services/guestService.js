const crypto=require("crypto");
const {pool}=require("../config/db");
const AppError=require("../utils/AppError");

async function createGuestSession(displayName,eventId) {
    if(!displayName||typeof displayName!=="string") throw new AppError("Guest name is required",400);
    const connection=await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [identityResult]=await connection.execute(`INSERT INTO identities () VALUES ()`);
      const identityId=identityResult.insertId;
      await connection.execute(`INSERT INTO profiles(identity_id,display_name) VALUES (?,?)`,
        [identityId,displayName.trim()]);
      const token=crypto.randomBytes(32).toString("hex");
      const hash=crypto.createHash("sha256").update(token).digest("hex");
      const expires=new Date(Date.now()+24*60*60*1000);
      await connection.execute(
        `INSERT INTO guest_sessions(identity_id,session_token_hash,expires_at) VALUES (?,?,?)`,
        [identityId,hash,expires]);
      await connection.commit();
      return {token,identityId,displayName:displayName.trim(),expiresAt:expires};
    } catch(error){await connection.rollback();throw error;} finally{connection.release();}
}

async function verifyGuestToken(token) {
    if(!token) throw new AppError("Guest session required",401);
    const hash=crypto.createHash("sha256").update(token).digest("hex");
    const [rows]=await pool.execute(
      `SELECT gs.identity_id AS identityId,gs.expires_at AS expiresAt,gs.revoked_at AS revokedAt,
              p.display_name AS displayName
       FROM guest_sessions gs JOIN profiles p ON p.identity_id=gs.identity_id
       WHERE gs.session_token_hash=? LIMIT 1`,[hash]);
    const guest=rows[0];
    if(!guest||guest.revokedAt||new Date(guest.expiresAt)<=new Date())
      throw new AppError("Guest session is invalid or expired",401);
    return guest;
}

module.exports={createGuestSession,verifyGuestToken};
