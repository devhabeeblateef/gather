const express = require("express");
const dotenv = require("dotenv");
dotenv.config();
const cors = require("cors");

const eventRoutes = require("./routes/eventRoutes");
const { checkDatabaseConnection } = require("./config/db");
const errorHandler = require("./middleware/errorMiddleware");


const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to the Gather API",
    });
});


app.use("/api/events", eventRoutes);

app.use(errorHandler);

const PORT = process.env.PORT || 3000;

async function startServer() {
    try{
        await checkDatabaseConnection();

        app.listen(PORT, () => {
        console.log(`Gather API is running on port ${PORT}`)});
    }
    catch(error){
        console.error("Failed to start the server:", error.message);
    }
}

startServer();

