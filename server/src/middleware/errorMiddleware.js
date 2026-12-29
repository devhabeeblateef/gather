function errorHandler(err, req, res, next){
    if (res.headersSent) {
        return next(err);
    }

    console.error(err);

    const statusCode = err.statusCode || 500;

    res.status(statusCode).json({
        success: false,
        message: statusCode >= 500 ? "Internal Server Error" : err.message
    });
}

module.exports = errorHandler;