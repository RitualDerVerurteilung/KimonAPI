import { Router } from "express";
import { Repository } from "../db/dbQueries.js";
import { pwCrypt } from "../utils/passwordCryptography.js";
import { tokens } from "../utils/jwt.js";
import { HttpError } from "../utils/http.js";

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v) => (typeof v === "string" ? v : "");

const issueTokens = (user) => ({
    access_token: tokens.signAccess(user),
    refresh_token: tokens.signRefresh(user),
});

// POST /auth/register
router.post("/register", async (req, res) => {
    const username = str(req.body?.username).trim();
    const email = str(req.body?.email).trim().toLowerCase();
    const password = str(req.body?.password);

    if (!username || username.length > 30) throw new HttpError(400, "username is required (max 30 characters)");
    if (!EMAIL_RE.test(email) || email.length > 255) throw new HttpError(400, "valid email is required");
    // bcrypt учитывает только первые 72 байта
    if (password.length < 6 || Buffer.byteLength(password) > 72) {
        throw new HttpError(400, "password must be 6-72 bytes long");
    }

    try {
        const user = await Repository.registerUser(username, email, await pwCrypt.hash(password));
        res.status(201).json({ user, ...issueTokens(user) });
    } catch (err) {
        if (err.code === "23505") {
            const field = err.constraint?.includes("email") ? "email" : "username";
            throw new HttpError(409, `User with this ${field} already exists`);
        }
        throw err;
    }
});

// POST /auth/login
router.post("/login", async (req, res) => {
    const email = str(req.body?.email).trim().toLowerCase();
    const password = str(req.body?.password);
    if (!email || !password) throw new HttpError(400, "email and password are required");

    const user = await Repository.getUserByEmail(email);
    if (!user || !(await pwCrypt.check(password, user.password_hash))) {
        throw new HttpError(401, "Invalid email or password");
    }

    const { password_hash, ...safeUser } = user;
    res.json({ user: safeUser, ...issueTokens(safeUser) });
});

// GET /auth/refresh — refresh_token в Body (для удобства принимается и из query)
router.get("/refresh", async (req, res) => {
    const refreshToken = req.body?.refresh_token ?? req.query.refresh_token;
    if (typeof refreshToken !== "string" || !refreshToken) throw new HttpError(400, "refresh_token is required");

    let payload;
    try {
        payload = tokens.verifyRefresh(refreshToken);
    } catch (err) {
        throw new HttpError(401, err.name === "TokenExpiredError" ? "Refresh token expired" : "Invalid refresh token");
    }

    // Роль берём из БД — она могла измениться с момента выдачи
    const user = await Repository.getUserById(Number(payload.sub));
    if (!user) throw new HttpError(401, "User no longer exists");

    res.json(issueTokens(user));
});

export default router;
