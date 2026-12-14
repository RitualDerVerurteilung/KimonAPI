import { Router } from "express";
import { Repository } from "../db/dbQueries.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { roleMiddleware } from "../middleware/roleMiddleware.js";
import { ROLES } from "../config.js";
import { HttpError, parseId } from "../utils/http.js";

export const meRouter = Router();
export const usersRouter = Router();

// GET /me
meRouter.get("/", authMiddleware, roleMiddleware(ROLES.USER, ROLES.PUBLISHER, ROLES.ADMIN), async (req, res) => {
    const user = await Repository.getUserById(req.user.id);
    if (!user) throw new HttpError(404, "User not found");
    res.json(user);
});

// GET /users/:id
usersRouter.get("/:id", async (req, res) => {
    const user = await Repository.getPublicUserById(parseId(req.params.id));
    if (!user) throw new HttpError(404, "User not found");
    res.json(user);
});
