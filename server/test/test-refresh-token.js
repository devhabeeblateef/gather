const {
    generateRefreshToken,
    hashRefreshToken
} = require("../src/utils/refreshToken");

const token = generateRefreshToken();
const hashedToken = hashRefreshToken(token);

console.log(hashedToken, token);