const {pool} = require("../config/db");

function mapEvent(row){
    if (!row) return null;

    return {
        id: row.id,
        ownerIdentityId: row.owner_identity_id,
        title: row.title,
        description: row.description,
        visibility: row.visibility,
        eventType: row.event_type,
        location: row.location,
        meetingUrl: row.meeting_url,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        capacity: row.capacity,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

async function getAllEvents(){
    const query = `
    SELECT * FROM events
    WHERE status IN ('scheduled','ongoing','completed')
      AND visibility = 'public'
`;

    const [rows] = await pool.execute(query);

    return rows.map(mapEvent);
}

async function getMineEvents(identityId){
    const [rows]=await pool.execute(
        `SELECT DISTINCT e.*
         FROM events e
         LEFT JOIN event_staff s ON s.event_id=e.id
         LEFT JOIN participations p ON p.event_id=e.id
         WHERE e.status!='deleted'
           AND (
             e.owner_identity_id=?
             OR s.identity_id=?
             OR (p.identity_id=? AND p.status IN ('confirmed','waitlisted'))
           )
         ORDER BY e.starts_at DESC`,
        [identityId,identityId,identityId]
    );
    return rows.map(mapEvent);
}

async function getEventById(eventId){
    const query = `
    SELECT * FROM events
    WHERE id = ? AND status != 'deleted'
`;

    const [rows] = await pool.execute(query, [eventId]);

    return mapEvent(rows[0] || null);
};

async function createEvent(eventData){
    const {
        ownerIdentityId,
        title,
        description,
        visibility,
        eventType,
        location,
        meetingUrl,
        startsAt,
        endsAt,
        capacity,
        status,
    } = eventData;
    const eventStatus=status || "draft";
    
    const query = 
       `INSERT INTO events (owner_identity_id, title, description, visibility, event_type, location, meeting_url, starts_at, ends_at, capacity, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const [result] = await pool.execute(query, [
        ownerIdentityId,
        title,
        description,
        visibility,
        eventType,
        location,
        meetingUrl,
        startsAt,
        endsAt,
        capacity,
        eventStatus
    ]);

    const [rows] = await pool.execute(
        "SELECT * FROM events WHERE id = ?",
        [result.insertId]
    );

    return mapEvent(rows[0] || null);
}

async function updateEvent(eventId, updates){
    const columnMap = {
        title: "title",
        description: "description",
        visibility: "visibility",
        eventType: "event_type",
        location: "location",
        meetingUrl: "meeting_url",
        startsAt: "starts_at",
        endsAt: "ends_at",
        capacity:"capacity",
        status:"status"
    };

    const keys = Object.keys(updates);

    const setClause = keys.map((key) => {
       return `${columnMap[key]} = ?`
    }).join(", ");

    const values = keys.map((key) => {
        return updates[key]
    });

    values.push(eventId);

    const query = `
    UPDATE events 
    SET ${setClause}, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `;

    await pool.execute(query, values);

    return getEventById(eventId);
}

async function deleteEvent(eventId){
    const query = `
        UPDATE events
        SET status = 'deleted',
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `;

    await pool.execute(query, [eventId]);

    const [rows] = await pool.execute(
        "SELECT * FROM events WHERE id = ?",
        [eventId]
    );

    return mapEvent(rows[0] || null);
}

async function getEventByIdIncludingDeleted(eventId) {
    const query = `
        SELECT * FROM events
        WHERE id = ?
    `;

    const [rows] = await pool.execute(query, [eventId]);

    return mapEvent(rows[0] || null);
}


module.exports = {createEvent, getEventById, getAllEvents, getMineEvents, updateEvent, deleteEvent, getEventByIdIncludingDeleted};