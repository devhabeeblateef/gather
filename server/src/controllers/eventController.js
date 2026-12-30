const {
       createEvent: createEventService,
       getEventById: getEventByIdService,
       getAllEvents: getAllEventsService,
       getMineEvents: getMineEventsService,
       updateEvent: updateEventService,
       deleteEvent: deleteEventService,
       getEventByIdIncludingDeleted: getEventByIdIncludingDeletedService
} = require("../services/eventService"); 

const AppError = require("../utils/AppError");
const crypto=require("crypto");
const {pool}=require("../config/db");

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
        "endsAt",
        "capacity",
        "status",
        "published"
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

        if (key === "capacity") {
            const numericCapacity = Number(req.body.capacity);
            if (!Number.isInteger(numericCapacity) || numericCapacity <= 0) {
                throw new AppError("Please provide a valid capacity",400);
            }
            updates.capacity=numericCapacity;
        }

        if (key === "published") {
            updates.status=req.body.published ? "scheduled" : "draft";
            delete updates.published;
        }

        if (key === "status") {
            if(!["draft","scheduled","ongoing","completed","cancelled"].includes(req.body.status)){
                throw new AppError("Please provide a valid event status",400);
            }
            updates.status=req.body.status;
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
        capacity,
        published,
        status
     } = req.body || {};

     const ownerIdentityId = req.user.identityId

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

    if (
        (published !== undefined && typeof published !== "boolean") ||
        (status !== undefined && !["draft","scheduled","ongoing","completed","cancelled"].includes(status))
    ){
        throw new AppError("Please provide a valid event publication status",400);
    }

    const eventStatus=status || (published===true ? "scheduled" : "draft");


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
        capacity: numericCapacity,
        status:eventStatus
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
    if(event.status==="draft"){
        const identityId=req.user?.identityId;
        let canViewDraft=false;
        if(identityId){
            const [owner]=await pool.execute(
                "SELECT id FROM events WHERE id=? AND owner_identity_id=? LIMIT 1",
                [eventId,identityId]
            );
            if(owner[0]) canViewDraft=true;
            if(!canViewDraft){
                const [staff]=await pool.execute(
                    "SELECT id FROM event_staff WHERE event_id=? AND identity_id=? LIMIT 1",
                    [eventId,identityId]
                );
                if(staff[0]) canViewDraft=true;
            }
        }
        if(!canViewDraft) throw new AppError("This event is not published",404);
    }
    if(event.visibility==="private"){
        const identityId=req.user?.identityId;
        let allowed=false;
        if(identityId){
            const [owner]=await pool.execute(
                "SELECT id FROM events WHERE id=? AND owner_identity_id=? LIMIT 1",
                [eventId,identityId]
            );
            if(owner[0]) allowed=true;
            if(!allowed){
                const [staff]=await pool.execute(
                    "SELECT id FROM event_staff WHERE event_id=? AND identity_id=? LIMIT 1",
                    [eventId,identityId]
                );
                if(staff[0]) allowed=true;
            }
        }
        const token=req.query?.token;
        if(!allowed&&token){
            const hash=crypto.createHash("sha256").update(token).digest("hex");
            const [invite]=await pool.execute(
                `SELECT id FROM invitations WHERE event_id=? AND token_hash=? AND status='pending'
                 AND expires_at>CURRENT_TIMESTAMP LIMIT 1`,
                [eventId,hash]
            );
            if(invite[0]) allowed=true;
        }
        if(!allowed) throw new AppError("This event is private",403);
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

const getMineEvents = async (req,res) => {
    const events=await getMineEventsService(req.user.identityId);
    return res.status(200).json({success:true,events});
};

module.exports = { createEvent, getEventById, getAllEvents, getMineEvents, updateEvent, deleteEvent };
