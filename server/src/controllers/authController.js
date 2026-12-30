const {registerUser: registerUserService, 
       loginUser: loginUserService,
       refreshUser: refreshUserService,
       logoutUser: logoutUserService
} = require("../services/authService");
const AppError = require("../utils/AppError");
async function registerUser(req, res){
    const {displayName, email, password} = req.body;

    if (
        typeof displayName !== "string" ||
        typeof email !== "string" ||
        typeof password !== "string" ||
        !displayName.trim() ||
        !email.trim() ||
        !password ||
        displayName.trim().length > 100 ||
        password.length < 8 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ){
        throw new AppError("Please provide a valid name, email and password", 400);
    }

    const userData = {
        displayName: displayName.trim(), 
        email: email.trim(), 
        password
    };

    const newUser = await registerUserService(userData);

    return res.status(201).json({
        success: true,
        message: "User Created",
        newUser
    });

}

// Login User
async function loginUser(req, res){
    const {email, password} = req.body;

    if (
        typeof email !== "string" ||
        typeof password !== "string" ||
        !email.trim() ||
        !password
    ){
        throw new AppError("Please provide a valid email or password", 400);
    }

    const loginData = {
        email: email.trim(),
        password
    };

    const result = await loginUserService(loginData);

    res.cookie("refreshToken", result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: "/api/auth"
    });

    return res.status(200).json({
        success: true,
        message: "Login successful",
        user: {
            accountId: result.accountId,
            identityId: result.identityId
        },
        accessToken: result.accessToken
    });
}

// Refresh Access Token
async function refreshUser(req, res){
    const rawRefreshToken = req.cookies?.refreshToken;

    if (typeof rawRefreshToken !== "string" || !rawRefreshToken) {
    throw new AppError("Invalid refresh token", 401);
}

    const result = await refreshUserService(rawRefreshToken);

    res.cookie("refreshToken", result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: "/api/auth"
    });

    return res.status(200).json({
        success: true,
        message: "Token refreshed successfully",
        accessToken: result.accessToken
    });
}

async function logoutUser(req, res){
    const rawRefreshToken = req.cookies?.refreshToken;

    await logoutUserService(rawRefreshToken);

    res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: 'lax',
        path: "/api/auth"
    });

    return res.status(200).json({
        success: true,
        message: "Logout successful"
    });
}

module.exports = {
    registerUser,
    loginUser,
    refreshUser,
    logoutUser
}