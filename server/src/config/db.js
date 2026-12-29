const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    allowPublicKeyRetrieval: true
});

// Health Check Function to Test Database Connection
async function checkDatabaseConnection() {
    await pool.query('SELECT 1');
    console.log('My SQL connection pool created successfully.');
}
module.exports = {
    pool,
    checkDatabaseConnection
}