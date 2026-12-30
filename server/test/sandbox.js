require("dotenv").config();

const { generateAccessToken } = require("../src/utils/jwt");

try {
    generateAccessToken({
        accountId: 6,
        identityId: undefined
    });
} catch (error) {
    console.log("Validation caught the error:", error.message);
}