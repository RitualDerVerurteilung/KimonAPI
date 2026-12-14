import { Router } from "express";
import { Repository } from "../db/dbQueries.js";
import { authMiddleware, optionalAuthMiddleware } from "../middleware/authMiddleware.js";
import { roleMiddleware } from "../middleware/roleMiddleware.js";
import { ROLES, GAME_STATUSES } from "../config.js";
import { HttpError, parseId, parseListQuery, paginated } from "../utils/http.js";

const router = Router();

// Все авторизованные роли; ограничения по владельцу — в canModify
const anyRole = roleMiddleware(ROLES.USER, ROLES.PUBLISHER, ROLES.ADMIN);

const isOwnerOrAdmin = (user, collection) =>
    user && (user.id === collection.user_id || user.role === ROLES.ADMIN);

// Находит коллекцию и проверяет право на изменение (владелец или admin)
const getModifiableCollection = async (req) => {
    const collection = await Repository.getCollectionById(parseId(req.params.collection_id ?? req.params.id));
    if (!collection) throw new HttpError(404, "Collection not found");
    if (!isOwnerOrAdmin(req.user, collection)) throw new HttpError(403, "You can only modify your own collections");
    return collection;
};

const parseTitle = (v) => {
    if (typeof v !== "string" || !v.trim() || v.trim().length > 255) {
        throw new HttpError(400, "title must be a non-empty string (max 255 characters)");
    }
    return v.trim();
};

// description: строка или null (очистка)
const parseDescription = (v) => {
    if (v === null || v === undefined) return null;
    if (typeof v !== "string" || !v.trim()) throw new HttpError(400, "description must be a non-empty string or null");
    return v.trim();
};

const parseRating = (v) => {
    if (v === null) return null;
    if (!Number.isInteger(v) || v < 1 || v > 5) throw new HttpError(400, "rating must be an integer from 1 to 5 or null");
    return v;
};

const parseStatus = (v) => {
    if (v === null) return null;
    if (!GAME_STATUSES.includes(v)) throw new HttpError(400, `status must be one of: ${GAME_STATUSES.join(", ")}`);
    return v;
};

// Принимаем и опечатку "raiting" из описания ручек
const pickRating = (body) => ("rating" in body ? body.rating : body.raiting);
const hasRating = (body) => "rating" in body || "raiting" in body;

// GET /collections?sort=asc|desc&filter=<title>&page=<n> — только публичные
router.get("/", async (req, res) => {
    const q = parseListQuery(req.query);
    const [rows, total] = await Promise.all([Repository.getCollections(q), Repository.countCollections(q)]);
    res.json(paginated(rows, total, q));
});

// GET /collections/:id — private только владельцу/admin (токен необязателен)
router.get("/:id", optionalAuthMiddleware, async (req, res) => {
    const collection = await Repository.getCollectionById(parseId(req.params.id));
    if (!collection || (collection.visibility === "private" && !isOwnerOrAdmin(req.user, collection))) {
        throw new HttpError(404, "Collection not found");
    }
    const games = await Repository.getCollectionGames(collection.id);
    res.json({ ...collection, games });
});

// POST /collections
router.post("/", authMiddleware, anyRole, async (req, res) => {
    const title = parseTitle(req.body?.title);
    const description = parseDescription(req.body?.description);
    res.status(201).json(await Repository.createCollection(req.user.id, title, description));
});

// PATCH /collections/:id
router.patch("/:id", authMiddleware, anyRole, async (req, res) => {
    const body = req.body ?? {};
    const fields = {};
    if ("title" in body) fields.title = parseTitle(body.title);
    if ("description" in body) fields.description = parseDescription(body.description);
    if (!Object.keys(fields).length) throw new HttpError(400, "Provide title and/or description");

    const collection = await getModifiableCollection(req);
    res.json(await Repository.updateCollection(collection.id, fields));
});

// DELETE /collections/:id
router.delete("/:id", authMiddleware, anyRole, async (req, res) => {
    const collection = await getModifiableCollection(req);
    await Repository.deleteCollection(collection.id);
    res.status(204).end();
});

// POST /collections/:collection_id/games — Body: game_id, rating?, status?
router.post("/:collection_id/games", authMiddleware, anyRole, async (req, res) => {
    const body = req.body ?? {};
    const gameId = parseId(body.game_id, "game_id");
    const rating = hasRating(body) ? parseRating(pickRating(body)) : null;
    const status = "status" in body ? parseStatus(body.status) : null;

    const collection = await getModifiableCollection(req);
    if (!(await Repository.getGameById(gameId))) throw new HttpError(404, "Game not found");

    try {
        res.status(201).json(await Repository.addGameToCollection(collection.id, gameId, rating, status));
    } catch (err) {
        if (err.code === "23505") throw new HttpError(409, "Game is already in this collection");
        throw err;
    }
});

// PATCH /collections/:collection_id/games/:game_id — Body: rating?, status?
router.patch("/:collection_id/games/:game_id", authMiddleware, anyRole, async (req, res) => {
    const body = req.body ?? {};
    const gameId = parseId(req.params.game_id, "game_id");
    const fields = {};
    if (hasRating(body)) fields.rating = parseRating(pickRating(body));
    if ("status" in body) fields.status = parseStatus(body.status);
    if (!Object.keys(fields).length) throw new HttpError(400, "Provide rating and/or status");

    const collection = await getModifiableCollection(req);
    const updated = await Repository.updateCollectionGame(collection.id, gameId, fields);
    if (!updated) throw new HttpError(404, "Game is not in this collection");
    res.json(updated);
});

// DELETE /collections/:collection_id/games/:game_id
router.delete("/:collection_id/games/:game_id", authMiddleware, anyRole, async (req, res) => {
    const gameId = parseId(req.params.game_id, "game_id");
    const collection = await getModifiableCollection(req);
    if (!(await Repository.removeGameFromCollection(collection.id, gameId))) {
        throw new HttpError(404, "Game is not in this collection");
    }
    res.status(204).end();
});

export default router;
