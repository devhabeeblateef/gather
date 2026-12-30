const jwt = require("jsonwebtoken");

function getAccessTokenSecret(){
    const secret = process.env.JWT_ACCESS_SECRET;

    if (!secret){
        throw new Error("JWT_ACCESS_SECRET is not configured");
    }

    return secret;
}

function generateAccessToken({identityId, accountId}){
    if (!identityId||
        !accountId 
    ){
        throw new Error("identity id and account id are required");
    }
    
    return jwt.sign(
        {accountId},
        getAccessTokenSecret(),
        {
            algorithm: "HS256",
            subject: String(identityId),
            expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m"
        }
    );
}

function verifyAccessToken(token){
    return jwt.verify(
        token,
        getAccessTokenSecret(),
        {
            algorithms: ["HS256"]
        }
    );
}

module.exports = {
    generateAccessToken,
    verifyAccessToken
};