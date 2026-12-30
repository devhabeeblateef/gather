const express=require("express");
const router=express.Router();
const requireAuth=require("../middleware/requireAuth");
const c=require("../controllers/appController");
const optionalAuth=require("../middleware/optionalAuth");
const requireEventManager=require("../middleware/requireEventRole");

router.get("/me",requireAuth,c.getMe);
router.patch("/profile",requireAuth,c.updateProfile);
router.post("/events/:eventId/join",requireAuth,c.joinEvent);
router.post("/events/:eventId/leave",requireAuth,c.leaveEvent);
router.get("/events/:eventId/participants",optionalAuth,c.getParticipants);
router.get("/profile/skills",requireAuth,c.getSkills);
router.put("/profile/skills",requireAuth,c.setSkills);
router.get("/profile/social-links",requireAuth,c.getSocialLinks);
router.put("/profile/social-links",requireAuth,c.setSocialLinks);
router.get("/events/:eventId/profile",requireAuth,c.getEventProfile);
router.put("/events/:eventId/profile",requireAuth,c.setEventProfile);
router.get("/events/:eventId/participants/:identityId/profile",optionalAuth,c.getAttendeeProfile);
router.get("/events/:eventId/participation",requireAuth,c.getParticipationStatus);
router.get("/events/:eventId/waitlist",requireAuth,requireEventManager,c.getWaitlist);

module.exports=router;
