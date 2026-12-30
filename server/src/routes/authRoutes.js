const express = require("express");
const { registerUser, loginUser, refreshUser, logoutUser } = require("../controllers/authController");

const router = express.Router();
const requireAuth=require("../middleware/requireAuth");
const {getMe}=require("../controllers/appController");
const loginRateLimit=require("../middleware/loginRateLimit");

router.post("/register", registerUser);
router.post("/login", loginRateLimit, loginUser);
router.post("/refresh", refreshUser);
router.post("/logout", logoutUser)
router.get("/me",requireAuth,getMe);

module.exports = router;