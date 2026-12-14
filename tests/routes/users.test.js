import { test, describe, before, after, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { startServer, tokenFor } from "../helpers.js";
import { Repository } from "../../src/db/dbQueries.js";

let s;
before(async () => { s = await startServer(); });
after(async () => { await s.close(); });
afterEach(() => { mock.restoreAll(); mock.method(console, "log", () => {}); });

describe("GET /me", () => {
    test("401 без токена", async () => {
        assert.equal((await s.request("GET", "/me")).status, 401);
    });

    test("401 с невалидным токеном", async () => {
        assert.equal((await s.request("GET", "/me", { token: "bad" })).status, 401);
    });

    test("403 при неизвестной роли", async () => {
        const r = await s.request("GET", "/me", { token: tokenFor(1, "guest") });
        assert.equal(r.status, 403);
    });

    test("200 для каждой из ролей user / publisher / admin", async () => {
        const get = mock.method(Repository, "getUserById", async (id) => ({ id, username: "u", email: "u@x.io", user_role: "user" }));
        for (const role of ["user", "publisher", "admin"]) {
            const r = await s.request("GET", "/me", { token: tokenFor(5, role) });
            assert.equal(r.status, 200);
            assert.equal(r.body.email, "u@x.io");
        }
        assert.deepEqual(get.mock.calls[0].arguments, [5]);
    });

    test("404, если пользователь удалён после выдачи токена", async () => {
        mock.method(Repository, "getUserById", async () => null);
        assert.equal((await s.request("GET", "/me", { token: tokenFor(5) })).status, 404);
    });
});

describe("GET /users/:id", () => {
    test("200: публичный профиль, токен не нужен", async () => {
        const get = mock.method(Repository, "getPublicUserById", async (id) => ({ id, username: "bob", user_role: "user", public_collections_count: 2 }));
        const r = await s.request("GET", "/users/12");
        assert.equal(r.status, 200);
        assert.equal(r.body.username, "bob");
        assert.deepEqual(get.mock.calls[0].arguments, [12]);
        assert.equal("email" in r.body, false);
    });

    test("404: нет пользователя", async () => {
        mock.method(Repository, "getPublicUserById", async () => null);
        assert.equal((await s.request("GET", "/users/999")).status, 404);
    });

    test("400: некорректный id", async () => {
        const get = mock.method(Repository, "getPublicUserById", async () => null);
        for (const id of ["abc", "0", "-1", "1.5"]) {
            assert.equal((await s.request("GET", `/users/${id}`)).status, 400);
        }
        assert.equal(get.mock.callCount(), 0);
    });
});
