const attempts = new Map();

function loginRateLimit(req,res,next) {
    if (req.path !== "/login") return next();
    const key = req.ip || "unknown";
    const now = Date.now();
    const record = attempts.get(key) || {count:0,resetAt:now+15*60*1000};
    if (now > record.resetAt) { record.count=0; record.resetAt=now+15*60*1000; }
    record.count += 1;
    attempts.set(key,record);
    if (record.count > 10) return res.status(429).json({success:false,message:"Too many login attempts. Try again later."});
    next();
}

module.exports=loginRateLimit;
