const {pool} = require("../config/db");
const AppError = require("../utils/AppError");

async function requireEventManager(req, res, next) {
    const eventId = Number(req.params.eventId);
    if (!Number.isInteger(eventId) || eventId <= 0) {
        throw new AppError("Please provide a valid event ID", 400);
    }

    const [rows] = await pool.execute(
        `SELECT owner_identity_id FROM events
         WHERE id = ? AND status != 'deleted' LIMIT 1`,
        [eventId]
    );
    if (!rows[0]) throw new AppError("Event not found", 404);
    if (String(rows[0].owner_identity_id) === String(req.user.identityId)) return next();

    const [staff] = await pool.execute(
        `SELECT staff_role FROM event_staff
         WHERE event_id = ? AND identity_id = ? LIMIT 1`,
        [eventId, req.user.identityId]
    );
    if (staff[0]?.staff_role === "co-host" || staff[0]?.staff_role === "moderator") return next();

    throw new AppError("You do not have permission to manage this event", 403);
}

module.exports = requireEventManager;
