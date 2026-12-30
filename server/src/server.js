const express = require("express");
const dotenv = require("dotenv");
dotenv.config();
const cors = require("cors");
const cookieParser = require("cookie-parser");

const eventRoutes = require("./routes/eventRoutes");
const authRoutes = require("./routes/authRoutes");
const appRoutes = require("./routes/appRoutes");
const networkRoutes=require("./routes/networkRoutes");
const { checkDatabaseConnection } = require("./config/db");
const errorHandler = require("./middleware/errorMiddleware");


const app = express();

const allowedOrigins = new Set([
    process.env.CLIENT_ORIGIN || "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5173"
]);
app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) return callback(null, true);
        if (/^https:\/\/([a-z0-9-]+\.)*vercel\.app$/i.test(origin)) return callback(null, true);
        return callback(new Error("Origin not allowed"));
    },
    credentials: true
}));
app.use(express.json());
app.use(cookieParser());

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to the Gather API",
    });
});


app.use("/api/events", eventRoutes);
app.use("/api/auth", authRoutes);
app.use("/api",appRoutes);
app.use("/api",networkRoutes);

app.use((req,res) => res.status(404).json({success:false,message:"Route not found"}));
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

if (require.main === module) startServer();

module.exports={app,startServer};

