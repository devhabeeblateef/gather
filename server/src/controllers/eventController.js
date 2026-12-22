const createEvent = (req, res) => {
    const { title, location, capacity } = req.body;

    // Data Sanitization and Validation
    const numericCapacity = Number(capacity);

    if (
        !title ||
        !location ||
        !capacity ||
        !Number.isInteger(numericCapacity) ||
        typeof location !="string" ||
        numericCapacity <= 0 ||
        typeof title !="string"
    ){
        // Invalid Request: Missing or invalid fields
        return res.status(400).json({
            success: false,
            message: "Please provide a valid title, location and positive integer capacity"
        });
    };

    // Valid Request: All fields are present and valid
    return res.status(201).json({
        success: true,
        message: "Event data created successfully",
        event:{
            title,
            location,
            capacity: numericCapacity,
        }
    });
};

const getEventById = (req, res) => {
    const eventId = req.params.eventId;

    if (!eventId) {
        return res.status(400).json({
            success: false,
            message: "Event ID is required"
        });
    }

    return res.status(200).json({
        success: true,
        eventId,
        message: `Details of the event ${eventId} will be fetched from the database`
    });
}

module.exports = { createEvent, getEventById };
