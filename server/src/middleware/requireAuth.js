const { verifyAccessToken } = require("../utils/jwt");
const AppError = require("../utils/AppError");
const {pool}=require("../config/db");

async function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw new AppError("Authentication required", 401);
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = verifyAccessToken(token);

        if (!decoded.accountId || !decoded.sub) {
            throw new AppError("Invalid access token", 401);
        }

        req.user = {
            accountId: decoded.accountId,
            identityId: decoded.sub
        };

        const [rows]=await pool.execute(
            "SELECT is_active FROM accounts WHERE id=? LIMIT 1",
            [decoded.accountId]
        );
        if (!rows[0]?.is_active) {
            throw new AppError("Account is inactive",403);
        }

        return next();

    } catch (error) {
        if (error instanceof AppError) {
            throw error;
        }

        throw new AppError("Invalid or expired access token", 401);
    }
}

module.exports = requireAuth;