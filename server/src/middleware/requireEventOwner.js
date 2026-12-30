const {pool}=require("../config/db");
const AppError=require("../utils/AppError");

async function requireEventOwner(req,res,next){
    const eventId=Number(req.params.eventId);
    if(!Number.isInteger(eventId)||eventId<=0) throw new AppError("Invalid event ID",400);
    const [rows]=await pool.execute(
        "SELECT owner_identity_id FROM events WHERE id=? AND status!='deleted' LIMIT 1",
        [eventId]
    );
    if(!rows[0]) throw new AppError("Event not found",404);
    if(String(rows[0].owner_identity_id)!==String(req.user.identityId))
        throw new AppError("Only the event owner may perform this action",403);
    next();
}

module.exports=requireEventOwner;
