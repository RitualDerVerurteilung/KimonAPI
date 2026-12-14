import express from 'express';
import cors from "cors";
import swaggerUI from "swagger-ui-express";

import { swaggerSpec } from "./swagger.js";
import authRouter from "./routes/auth.js";
import { meRouter, usersRouter } from "./routes/users.js";
import gamesRouter from "./routes/games.js";
import collectionsRouter from "./routes/collections.js";

export const app = express();

app.use(cors());
app.use(express.json());

// Логирование в консоль (пароли и токены в логи не попадают)
app.use((req, res, next) => {
    res.on('finish', () => {
        console.log(`[${new Date().toISOString()}] [${req.method}] ${res.statusCode} ${req.path}`);
    })
    next();
})

app.get('/', (req, res) => {
    res.send('Главная страница');
});

app.use("/api-docs", swaggerUI.serve, swaggerUI.setup(swaggerSpec));

app.use("/auth", authRouter);
app.use("/me", meRouter);
app.use("/users", usersRouter);
app.use("/games", gamesRouter);
app.use("/collections", collectionsRouter);

// 404 для всех остальных маршрутов
app.use((req, res) => {
    res.status(404).json({ error: "Not found" });
});

// Обработчик ошибок
app.use((err, req, res, next) => {
    if (err.status && err.status < 500) {
        // HttpError, а также ошибки body-parser (невалидный JSON и т.п.)
        return res.status(err.status).json({ error: err.expose === false ? "Bad request" : err.message });
    }
    console.error("Unhandled error:", err);
    res.status(500).json({ error: "Internal server error" });
});
