import jwt from "jsonwebtoken";
import { config } from "../config.js";

export const tokens = {
    signAccess: (user) =>
        jwt.sign({ sub: user.id, role: user.user_role }, config.accessSecret, { expiresIn: config.accessExpiresIn }),

    signRefresh: (user) =>
        jwt.sign({ sub: user.id }, config.refreshSecret, { expiresIn: config.refreshExpiresIn }),

    verifyAccess: (token) => jwt.verify(token, config.accessSecret),
    verifyRefresh: (token) => jwt.verify(token, config.refreshSecret),
};
