const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const eventRoutes = require("./routes/eventRoutes");

dotenv.config();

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


const PORT = process.env.PORT || 3000;

app.listen( PORT, () => {
    console.log(`Gather API is running on port ${PORT}`);
});