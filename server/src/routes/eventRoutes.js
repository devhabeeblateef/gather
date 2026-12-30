const express = require("express");

const router = express.Router();

const {createEvent, getEventById, getAllEvents, updateEvent, deleteEvent} = require("../controllers/eventController");




router.post("/", createEvent);

router.get("/:eventId", getEventById);

router.patch("/:eventId", updateEvent);

router.delete("/:eventId", deleteEvent);

router.get("/", getAllEvents)

module.exports = router;