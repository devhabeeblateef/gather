const express = require("express");

const router = express.Router();

const {createEvent, getEventById} = require("../controllers/eventController");

router.post("/", createEvent);

router.get("/:eventId", getEventById);

module.exports = router;