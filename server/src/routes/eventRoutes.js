const express = require("express");

const router = express.Router();

const {createEvent, getEventById, getAllEvents, getMineEvents, updateEvent, deleteEvent} = require("../controllers/eventController");

const requireAuth = require("../middleware/requireAuth");
const requireEventManager=require("../middleware/requireEventRole");
const requireEventOwner=require("../middleware/requireEventOwner");
const optionalAuth=require("../middleware/optionalAuth");

// Public
router.get("/mine", requireAuth, getMineEvents);
router.get("/:eventId", optionalAuth, getEventById);
router.get("/", getAllEvents)


// Private
router.post("/", requireAuth, createEvent);
router.patch("/:eventId", requireAuth, requireEventManager, updateEvent);
router.delete("/:eventId", requireAuth, requireEventOwner, deleteEvent);


module.exports = router;