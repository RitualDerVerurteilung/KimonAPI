import { Router } from "express";
import { Repository } from "../db/dbQueries.js";
import { HttpError, parseId, parseListQuery, paginated } from "../utils/http.js";

const router = Router();

// GET /games?sort=asc|desc&filter=<title>&page=<n>
router.get("/", async (req, res) => {
    const q = parseListQuery(req.query);
    const [games, total] = await Promise.all([Repository.getGames(q), Repository.countGames(q)]);
    res.json(paginated(games, total, q));
});

// GET /games/:id
router.get("/:id", async (req, res) => {
    const game = await Repository.getGameById(parseId(req.params.id));
    if (!game) throw new HttpError(404, "Game not found");
    res.json(game);
});

export default router;
