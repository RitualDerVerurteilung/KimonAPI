import { test, describe, before, after, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { startServer, tokenFor, signWith } from "../helpers.js";
import { Repository } from "../../src/db/dbQueries.js";
import { pwCrypt } from "../../src/utils/passwordCryptography.js";
import { tokens } from "../../src/utils/jwt.js";
import { config } from "../../src/config.js";

let s;
before(async () => { s = await startServer(); });
after(async () => { await s.close(); });
afterEach(() => { mock.restoreAll(); mock.method(console, "log", () => {}); });

const dbUser = { id: 1, username: "alice", email: "a@x.io", user_role: "user" };

describe("POST /auth/register", () => {
    test("201: создаёт пользователя, хэширует пароль, нормализует email, выдаёт токены", async () => {
        const reg = mock.method(Repository, "registerUser", async (u, e) => ({ ...dbUser, username: u, email: e }));
        const r = await s.request("POST", "/auth/register", { body: { username: " alice ", email: "A@X.io", password: "secret1" } });
        assert.equal(r.status, 201);
        const [username, email, hash] = reg.mock.calls[0].arguments;
        assert.equal(username, "alice");
        assert.equal(email, "a@x.io");
        assert.notEqual(hash, "secret1");
        assert.equal(await pwCrypt.check("secret1", hash), true);
        assert.equal(r.body.user.email, "a@x.io");
        assert.equal(tokens.verifyAccess(r.body.access_token).sub, 1);
        assert.equal(tokens.verifyRefresh(r.body.refresh_token).sub, 1);
        assert.equal("password_hash" in r.body.user, false);
    });

    const bad = [
        ["нет username", { email: "a@x.io", password: "secret1" }],
        ["username длиннее 30", { username: "x".repeat(31), email: "a@x.io", password: "secret1" }],
        ["некорректный email", { username: "a", email: "nope", password: "secret1" }],
        ["короткий пароль", { username: "a", email: "a@x.io", password: "123" }],
        ["пароль > 72 байт", { username: "a", email: "a@x.io", password: "x".repeat(73) }],
        ["не строки", { username: 1, email: 2, password: 3 }],
    ];
    for (const [name, body] of bad) {
        test(`400: ${name}`, async () => {
            const reg = mock.method(Repository, "registerUser", async () => dbUser);
            const r = await s.request("POST", "/auth/register", { body });
            assert.equal(r.status, 400);
            assert.equal(reg.mock.callCount(), 0);
        });
    }

    test("400: пустое тело", async () => {
        assert.equal((await s.request("POST", "/auth/register")).status, 400);
    });

    test("400: невалидный JSON", async () => {
        assert.equal((await s.request("POST", "/auth/register", { rawBody: "{bad" })).status, 400);
    });

    test("409: email уже занят", async () => {
        mock.method(Repository, "registerUser", async () => { throw Object.assign(new Error("dup"), { code: "23505", constraint: "app_user_email_key" }); });
        const r = await s.request("POST", "/auth/register", { body: { username: "a", email: "a@x.io", password: "secret1" } });
        assert.equal(r.status, 409);
        assert.match(r.body.error, /email/);
    });

    test("409: username уже занят", async () => {
        mock.method(Repository, "registerUser", async () => { throw Object.assign(new Error("dup"), { code: "23505", constraint: "app_user_username_key" }); });
        const r = await s.request("POST", "/auth/register", { body: { username: "a", email: "a@x.io", password: "secret1" } });
        assert.equal(r.status, 409);
        assert.match(r.body.error, /username/);
    });

    test("500: неожиданная ошибка БД не раскрывается", async () => {
        mock.method(console, "error", () => {});
        mock.method(Repository, "registerUser", async () => { throw new Error("connection refused secret-host"); });
        const r = await s.request("POST", "/auth/register", { body: { username: "a", email: "a@x.io", password: "secret1" } });
        assert.equal(r.status, 500);
        assert.deepEqual(r.body, { error: "Internal server error" });
    });
});

describe("POST /auth/login", () => {
    let hash;
    before(async () => { hash = await pwCrypt.hash("secret1"); });

    test("200: верные данные -> пользователь без хэша и токены", async () => {
        const get = mock.method(Repository, "getUserByEmail", async () => ({ ...dbUser, password_hash: hash }));
        const r = await s.request("POST", "/auth/login", { body: { email: " A@x.io ", password: "secret1" } });
        assert.equal(r.status, 200);
        assert.deepEqual(get.mock.calls[0].arguments, ["a@x.io"]);
        assert.equal("password_hash" in r.body.user, false);
        assert.equal(tokens.verifyAccess(r.body.access_token).role, "user");
        assert.ok(r.body.refresh_token);
    });

    test("401: неверный пароль", async () => {
        mock.method(Repository, "getUserByEmail", async () => ({ ...dbUser, password_hash: hash }));
        const r = await s.request("POST", "/auth/login", { body: { email: "a@x.io", password: "wrong" } });
        assert.equal(r.status, 401);
        assert.equal(r.body.error, "Invalid email or password");
    });

    test("401: пользователя нет (то же сообщение — не раскрываем существование)", async () => {
        mock.method(Repository, "getUserByEmail", async () => null);
        const r = await s.request("POST", "/auth/login", { body: { email: "q@x.io", password: "secret1" } });
        assert.equal(r.status, 401);
        assert.equal(r.body.error, "Invalid email or password");
    });

    test("400: нет email или пароля", async () => {
        assert.equal((await s.request("POST", "/auth/login", { body: { email: "a@x.io" } })).status, 400);
        assert.equal((await s.request("POST", "/auth/login", { body: { password: "x" } })).status, 400);
        assert.equal((await s.request("POST", "/auth/login")).status, 400);
    });
});

describe("GET /auth/refresh", () => {
    test("200: refresh_token в теле -> новая пара токенов, роль из БД", async () => {
        const get = mock.method(Repository, "getUserById", async () => ({ ...dbUser, user_role: "admin" }));
        const r = await s.request("GET", "/auth/refresh", { body: { refresh_token: tokens.signRefresh(dbUser) } });
        assert.equal(r.status, 200);
        assert.deepEqual(get.mock.calls[0].arguments, [1]);
        assert.equal(tokens.verifyAccess(r.body.access_token).role, "admin");
        assert.ok(tokens.verifyRefresh(r.body.refresh_token));
    });

    test("200: refresh_token в query", async () => {
        mock.method(Repository, "getUserById", async () => dbUser);
        const r = await s.request("GET", `/auth/refresh?refresh_token=${tokens.signRefresh(dbUser)}`);
        assert.equal(r.status, 200);
    });

    test("400: токен не передан", async () => {
        assert.equal((await s.request("GET", "/auth/refresh")).status, 400);
        assert.equal((await s.request("GET", "/auth/refresh", { body: { refresh_token: 123 } })).status, 400);
    });

    test("401: мусор, access вместо refresh, просроченный", async () => {
        const expired = signWith({ sub: 1 }, config.refreshSecret, { expiresIn: -5 });
        for (const t of ["garbage", tokenFor(1), expired]) {
            const r = await s.request("GET", "/auth/refresh", { body: { refresh_token: t } });
            assert.equal(r.status, 401);
        }
        const r = await s.request("GET", "/auth/refresh", { body: { refresh_token: expired } });
        assert.equal(r.body.error, "Refresh token expired");
    });

    test("401: пользователь удалён", async () => {
        mock.method(Repository, "getUserById", async () => null);
        const r = await s.request("GET", "/auth/refresh", { body: { refresh_token: tokens.signRefresh(dbUser) } });
        assert.equal(r.status, 401);
        assert.equal(r.body.error, "User no longer exists");
    });
});
