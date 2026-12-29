require("dotenv").config();
const { pool } = require("../src/config/db");


async function testConnection() {
    let connection;

    try {
        connection = await pool.getConnection();

        console.log("MySQL connected successfully!");

        const [rows] = await connection.query("SHOW TABLES");
        console.log(rows);

    } catch (error) {
        console.error("MySQL connection failed:", error.message);
        process.exitCode = 1;

    } finally {
        if (connection) {
            connection.release();
        }

        await pool.end();
    }
}

testConnection();