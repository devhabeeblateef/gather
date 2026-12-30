const {verifyAccessToken}=require("../utils/jwt");

function optionalAuth(req,res,next){
    const header=req.headers.authorization;
    if(!header?.startsWith("Bearer ")) return next();
    try{
        const decoded=verifyAccessToken(header.slice(7));
        req.user={accountId:decoded.accountId,identityId:decoded.sub};
    }catch(error){}
    next();
}

module.exports=optionalAuth;
