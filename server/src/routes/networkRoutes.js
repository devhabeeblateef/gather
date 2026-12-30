const express=require("express");
const router=express.Router();
const requireAuth=require("../middleware/requireAuth");
const requireEventManager=require("../middleware/requireEventRole");
const requireEventOwner=require("../middleware/requireEventOwner");
const c=require("../controllers/networkController");

router.post("/events/:eventId/invitations",requireAuth,requireEventManager,c.createInvitation);
router.get("/events/:eventId/invitations",requireAuth,requireEventManager,c.listInvitations);
router.get("/events/:eventId/invitations/validate",c.validateInvitation);
router.delete("/events/:eventId/invitations/:invitationId",requireAuth,requireEventManager,c.revokeInvitation);
router.post("/events/:eventId/roles",requireAuth,requireEventOwner,c.addRole);
router.delete("/events/:eventId/roles/:identityId",requireAuth,requireEventOwner,c.removeRole);
router.get("/events/:eventId/roles",requireAuth,requireEventManager,c.listRoles);
router.post("/events/:eventId/guest-session",c.createGuest);
router.post("/events/:eventId/guest-join",c.joinGuest);
router.post("/events/:eventId/guest-leave",c.leaveGuest);
router.post("/events/:eventId/waitlist-offers",requireAuth,requireEventManager,c.createWaitlistOffer);

module.exports=router;
