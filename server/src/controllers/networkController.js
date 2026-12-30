const AppError=require("../utils/AppError");
const invitations=require("../services/invitationService");
const guest=require("../services/guestService");
const participation=require("../services/participationService");
const {pool}=require("../config/db");
const QRCode=require("qrcode");

async function createInvitation(req,res){
 if(!Number.isInteger(Number(req.params.eventId))||Number(req.params.eventId)<=0){
  throw new AppError("Invalid event ID",400);
 }
 const invitation=await invitations.createInvitation(Number(req.params.eventId),req.body||{});
 const origin=(process.env.PUBLIC_APP_URL||process.env.CLIENT_ORIGIN||"http://localhost:5173").replace(/\/+$/,"");
 const url=`${origin}/invite/${req.params.eventId}?token=${invitation.token}`;
 const qrDataUrl=await QRCode.toDataURL(url,{width:360,margin:1});
 res.status(201).json({success:true,...invitation,url,qrDataUrl});
}
async function listInvitations(req,res){res.json({success:true,invitations:await invitations.listInvitations(Number(req.params.eventId))});}
async function validateInvitation(req,res){res.json({success:true,event:await invitations.validateInvitation(Number(req.params.eventId),req.query.token)});}
async function revokeInvitation(req,res){await invitations.revokeInvitation(Number(req.params.eventId),Number(req.params.invitationId));res.json({success:true,message:"Invitation revoked"});}

async function createWaitlistOffer(req,res){
 const result=await participation.createWaitlistOffer(
  Number(req.params.eventId),
  Number(req.body?.participationId),
  req.body?.expiresAt
 );
 res.status(result.alreadyExists?200:201).json({success:true,...result});
}

async function addRole(req,res){
 const eventId=Number(req.params.eventId), identityId=Number(req.body?.identityId);
 if(!identityId||!["co-host","moderator"].includes(req.body?.role)) throw new AppError("Valid identity ID and role are required",400);
 await pool.execute(`INSERT INTO event_staff(event_id,identity_id,staff_role) VALUES (?,?,?)
 ON DUPLICATE KEY UPDATE staff_role=VALUES(staff_role)`,[eventId,identityId,req.body.role]);
 res.status(201).json({success:true,message:"Event role updated"});
}
async function removeRole(req,res){
 await pool.execute(`DELETE FROM event_staff WHERE event_id=? AND identity_id=?`,
 [Number(req.params.eventId),Number(req.params.identityId)]);
 res.json({success:true,message:"Event role removed"});
}
async function listRoles(req,res){
 const [rows]=await pool.execute(`SELECT es.identity_id AS identityId,es.staff_role AS role,p.display_name AS displayName
 FROM event_staff es JOIN profiles p ON p.identity_id=es.identity_id WHERE es.event_id=?`,
 [Number(req.params.eventId)]);
 res.json({success:true,roles:rows});
}

async function createGuest(req,res){
 const result=await guest.createGuestSession(req.body?.displayName,Number(req.params.eventId));
 res.cookie("guestSession",result.token,{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",maxAge:24*60*60*1000,path:"/"});
 res.status(201).json({success:true,guest:{identityId:result.identityId,displayName:result.displayName}});
}
async function joinGuest(req,res){
 const token=req.cookies?.guestSession||req.headers["x-guest-session"];
 const guestIdentity=await guest.verifyGuestToken(token);
 const result=await participation.joinEvent(Number(req.params.eventId),guestIdentity.identityId,{invitationToken:req.body?.invitationToken});
 res.json({success:true,status:result.status});
}

async function leaveGuest(req,res){
 const token=req.cookies?.guestSession||req.headers["x-guest-session"];
 const guestIdentity=await guest.verifyGuestToken(token);
 await participation.leaveEvent(Number(req.params.eventId),guestIdentity.identityId);
 res.json({success:true,message:"Guest left the event"});
}

module.exports={createInvitation,listInvitations,validateInvitation,revokeInvitation,createWaitlistOffer,addRole,removeRole,listRoles,createGuest,joinGuest,leaveGuest};
