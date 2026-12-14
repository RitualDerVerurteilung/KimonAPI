import { tokens } from "../utils/jwt.js";

const extractToken = (req) => {
    const header = req.headers.authorization;
    if (!header) return null;
    const [scheme, token] = header.split(" ");
    return scheme === "Bearer" && token ? token : null;
};

const unauthorized = (res, message) => res.status(401).json({ error: message });

// Проверяет, что пользователь вошёл (валидный access Bearer token). Кладёт req.user = { id, role }
export const authMiddleware = (req, res, next) => {
    const token = extractToken(req);
    if (!token) return unauthorized(res, "Authorization token required");

    try {
        const payload = tokens.verifyAccess(token);
        req.user = { id: Number(payload.sub), role: payload.role };
        next();
    } catch (err) {
        return unauthorized(res, err.name === "TokenExpiredError" ? "Token expired" : "Invalid token");
    }
};

// Необязательная авторизация: без токена просто идём дальше, с невалидным — 401
export const optionalAuthMiddleware = (req, res, next) => {
    if (!req.headers.authorization) return next();
    return authMiddleware(req, res, next);
};
