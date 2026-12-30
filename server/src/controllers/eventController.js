const {
       createEvent: createEventService,
       getEventById: getEventByIdService,
       getAllEvents: getAllEventsService,
       updateEvent: updateEventService,
       deleteEvent: deleteEventService,
       getEventByIdIncludingDeleted: getEventByIdIncludingDeletedService
} = require("../services/eventService"); 

const AppError = require("../utils/AppError");

const deleteEvent = async (req, res) => {
    const eventId = req.params.eventId;

    if (!eventId || !Number.isInteger(Number(eventId)) || Number(eventId) <= 0) {
        throw new AppError("Please provide a valid event ID", 400);
    }

    const event = await getEventByIdIncludingDeletedService(eventId);

    if (!event) {
        throw new AppError("Event not found", 404);
    }

    if (event.status === "deleted") {
        throw new AppError("Event has already been deleted", 400);
    }

    const deletedEvent = await deleteEventService(eventId);

    return res.status(200).json({
        success: true,
        message: "Event deleted successfully",
        event: deletedEvent
    });
};

const updateEvent = async (req, res) => {
    const eventId = req.params.eventId;

    if (!eventId || !Number.isInteger(Number(eventId)) || Number(eventId) <= 0) {
        throw new AppError("Please provide a valid event ID", 400);
    }

    // Ensure the request body is a JSON object
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        throw new AppError("Request body must be a JSON object", 400);
    }

    const event = await getEventByIdService(eventId);

    if (!event) {
        throw new AppError("Event not found", 404);
    }

    const objKeys = Object.keys(req.body);

    if (objKeys.length === 0) {
        throw new AppError("Please provide at least one field to update", 400);
    }

    const allowedFields = [
        "title",
        "description",
        "visibility",
        "eventType",
        "location",
        "meetingUrl",
        "startsAt",
        "endsAt"
    ];

    const invalidEntries = objKeys.some(
        (key) => !allowedFields.includes(key)
    );

    if (invalidEntries) {
        throw new AppError("You are not allowed to update one or more of these fields", 400);
    }

    // Create a separate object for validated and normalized updates
    const updates = { ...req.body };

    objKeys.forEach((key) => {

        if (key === "title") {
            const { title } = req.body;

            if (
                typeof title !== "string" ||
                !title.trim() ||
                title.trim().length > 1200
            ) {
                throw new AppError("Please provide a valid title", 400);
            }

            updates.title = title.trim();
        }

        if (key === "description") {
            const { description } = req.body;

            if (
                description !== null &&
                (typeof description !== "string" || description.length > 65535)
            ) {
                throw new AppError("Please provide a valid description", 400);
            }
        }

        if (key === "visibility") {
            const { visibility } = req.body;

            if (!["public", "private"].includes(visibility)) {
                throw new AppError("Please provide a valid visibility type", 400);
            }
        }

        if (key === "eventType") {
            const { eventType } = req.body;

            if (!["physical", "virtual", "hybrid"].includes(eventType)) {
                throw new AppError("Please provide a valid event type", 400);
            }
        }

        if (key === "location") {
            const { location } = req.body;

            if (
                location !== null &&
                (typeof location !== "string" || location.length > 255)
            ) {
                throw new AppError("Please provide a valid location", 400);
            }
        }

        if (key === "meetingUrl") {
            const { meetingUrl } = req.body;

            if (
                meetingUrl !== null &&
                (typeof meetingUrl !== "string" || meetingUrl.length > 500)
            ) {
                throw new AppError("Please provide a valid meeting URL", 400);
            }
        }

        if (key === "startsAt" || key === "endsAt") {
            const date = new Date(req.body[key]);

            if (Number.isNaN(date.getTime())) {
                throw new AppError(`Please provide a valid ${key} date`, 400);
            }

            updates[key] = date;
        }
    });

    // Compare the resulting start and end dates
    const startDate = Object.hasOwn(updates, "startsAt")
        ? updates.startsAt
        : new Date(event.startsAt);

    const endDate = Object.hasOwn(updates, "endsAt")
        ? updates.endsAt
        : new Date(event.endsAt);

    if (startDate >= endDate) {
        throw new AppError(
            "The event start date must be earlier than the end date",
            400
        );
    }

    const updatedEvent = await updateEventService(eventId, updates);

    return res.status(200).json({
        success: true,
        message: "Event updated successfully",
        event: updatedEvent
    });
};

const createEvent = async (req, res) => {
    const { 
        title,
        description,
        visibility,
        eventType,
        location,
        meetingUrl,
        startsAt,
        endsAt,
        capacity
     } = req.body || {};

     const ownerIdentityId = 1; // Placeholder for the owner identity ID, replace with actual logic to get the authenticated user's ID

    // Data Sanitization and Validation
    const numericCapacity = Number(capacity);

    if (
        typeof capacity !== "number" &&
        typeof capacity !== "string"
    ){
        throw new AppError("Capacity must be a number", 400);
    }

    if (
        typeof title !== "string" ||
        !title.trim() ||
        title.length > 1200 ||
        !["public", "private"].includes(visibility) ||
        !["physical", "virtual", "hybrid"].includes(eventType) ||
        !Number.isInteger(numericCapacity) ||
        numericCapacity <= 0 ||
        !startsAt ||
        !endsAt  ||
        (description !== undefined && description !== null && typeof description !== "string") ||
        (location !== undefined && location !== null && typeof location !== "string") ||
        (meetingUrl !== undefined && meetingUrl !== null && typeof meetingUrl !== "string") ||
        description?.length > 65535 ||
        location?.length > 255 ||
        meetingUrl?.length > 500 
    ){
        throw new AppError("Please provide valid event details", 400);
    };


    const startDate = new Date(startsAt);
    const endDate = new Date(endsAt);

    if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime()) ||
        startDate >= endDate
    ){
        throw new AppError("Please provide valid start and end dates. The end date must be after the start date", 400);
    }


    const event = await createEventService({
        ownerIdentityId,
        title: title.trim(),
        description: description ?? null,
        visibility,
        eventType,
        location: location ?? null,
        meetingUrl: meetingUrl ?? null,
        startsAt: startDate,
        endsAt: endDate,
        capacity: numericCapacity
    });


    // Valid Request: All fields are present and valid
    return res.status(201).json({
        success: true,
        message: "Event data created successfully",
        event
    });
};

const getEventById = async (req, res) => {
    const eventId = req.params.eventId;

    if (!eventId || !Number.isInteger(Number(eventId)) || Number(eventId) <= 0) {
        throw new AppError("Please provide a valid event ID", 400);
    }

    const event = await getEventByIdService(eventId);

    if (!event){
        throw new AppError("Event not found", 404);
    }


    return res.status(200).json({
        success: true,
        event
    });
}

const getAllEvents = async (req, res) => {
    const events = await getAllEventsService();

    return res.status(200).json({
        success: true,
        events       
    });
}

module.exports = { createEvent, getEventById, getAllEvents, updateEvent, deleteEvent };
