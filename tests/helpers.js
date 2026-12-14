import http from "node:http";
import { once } from "node:events";
import { mock } from "node:test";
import jwt from "jsonwebtoken";
import { app } from "../src/createApp.js";
import { config } from "../src/config.js";

// Поднимает приложение на случайном порту. Логи приложения глушим.
export const startServer = async () => {
    mock.method(console, "log", () => {});
    const server = app.listen(0);
    await once(server, "listening");
    const { port } = server.address();

    // node:http, а не fetch — fetch не умеет GET с телом (нужно для /auth/refresh)
    const request = (method, path, { body, token, rawBody } = {}) =>
        new Promise((resolve, reject) => {
            const payload = rawBody ?? (body === undefined ? undefined : JSON.stringify(body));
            const headers = { "content-type": "application/json" };
            if (token) headers.authorization = `Bearer ${token}`;
            if (payload !== undefined) headers["content-length"] = Buffer.byteLength(payload);

            const req = http.request({ host: "127.0.0.1", port, method, path, headers }, (res) => {
                let data = "";
                res.on("data", (c) => (data += c));
                res.on("end", () => {
                    let parsed = data;
                    try { parsed = data ? JSON.parse(data) : null; } catch { /* не JSON */ }
                    resolve({ status: res.statusCode, body: parsed });
                });
            });
            req.on("error", reject);
            if (payload !== undefined) req.write(payload);
            req.end();
        });

    const close = () => new Promise((resolve) => server.close(resolve));
    return { request, close };
};

// Валидный access-токен для тестов
export const tokenFor = (id = 1, role = "user") =>
    jwt.sign({ sub: id, role }, config.accessSecret, { expiresIn: "5m" });

export const signWith = (payload, secret, opts = {}) => jwt.sign(payload, secret, opts);
