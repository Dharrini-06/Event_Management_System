const jwt = require("jsonwebtoken");

const authenticateToken = (req, res, next) => {
    const authorization = req.headers.authorization;
    const [scheme, token] = authorization ? authorization.split(" ") : [];

    if (scheme !== "Bearer" || !token) {
        return res.status(401).json({ message: "Authentication token required" });
    }

    if (!process.env.JWT_SECRET) {
        return next(new Error("JWT_SECRET is not configured"));
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);

        if (
            typeof payload !== "object" ||
            payload === null ||
            typeof payload.id !== "string"
        ) {
            return res.status(401).json({ message: "Invalid authentication token" });
        }

        req.user = payload;
        return next();
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
            return res.status(401).json({ message: "Invalid or expired authentication token" });
        }

        return next(error);
    }
};

const authorizeRoles = (...allowedRoles) => (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ message: "Authentication required" });
    }

    if (!allowedRoles.includes(req.user.role)) {
        return res.status(403).json({ message: "You do not have permission to access this resource" });
    }

    return next();
};

module.exports = { authenticateToken, authorizeRoles };