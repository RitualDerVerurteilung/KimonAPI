import { test, describe, before, after, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "../helpers.js";
import { Repository } from "../../src/db/dbQueries.js";

let s;
before(async () => { s = await startServer(); });
after(async () => { await s.close(); });
afterEach(() => { mock.restoreAll(); mock.method(console, "log", () => {}); });

describe("GET /games", () => {
    test("200: значения по умолчанию, пагинация по 21", async () => {
        const list = mock.method(Repository, "getGames", async () => [{ id: 1 }]);
        const count = mock.method(Repository, "countGames", async () => 25);
        const r = await s.request("GET", "/games");
        assert.equal(r.status, 200);
        assert.deepEqual(r.body, { data: [{ id: 1 }], page: 1, limit: 21, total: 25, total_pages: 2 });
        assert.deepEqual(list.mock.calls[0].arguments[0], { sort: "asc", filter: null, page: 1, limit: 21, offset: 0 });
        assert.equal(count.mock.callCount(), 1);
    });

    test("sort, filter и page передаются в репозиторий", async () => {
        const list = mock.method(Repository, "getGames", async () => []);
        mock.method(Repository, "countGames", async () => 0);
        const r = await s.request("GET", "/games?sort=desc&filter=cat&page=3");
        assert.equal(r.status, 200);
        assert.deepEqual(list.mock.calls[0].arguments[0], { sort: "desc", filter: "cat", page: 3, limit: 21, offset: 42 });
        assert.equal(r.body.page, 3);
    });

    test("400: неверные sort / page", async () => {
        const list = mock.method(Repository, "getGames", async () => []);
        mock.method(Repository, "countGames", async () => 0);
        assert.equal((await s.request("GET", "/games?sort=title")).status, 400);
        assert.equal((await s.request("GET", "/games?page=0")).status, 400);
        assert.equal((await s.request("GET", "/games?page=abc")).status, 400);
        assert.equal(list.mock.callCount(), 0);
    });
});

describe("GET /games/:id", () => {
    test("200: одна игра", async () => {
        const get = mock.method(Repository, "getGameById", async (id) => ({ id, title: "Catan", genres: [] }));
        const r = await s.request("GET", "/games/3");
        assert.equal(r.status, 200);
        assert.equal(r.body.title, "Catan");
        assert.deepEqual(get.mock.calls[0].arguments, [3]);
    });

    test("404: нет игры", async () => {
        mock.method(Repository, "getGameById", async () => null);
        assert.equal((await s.request("GET", "/games/999")).status, 404);
    });

    test("400: некорректный id", async () => {
        assert.equal((await s.request("GET", "/games/abc")).status, 400);
    });
});

describe("Прочее", () => {
    test("GET / отвечает, неизвестный маршрут -> 404 JSON", async () => {
        assert.equal((await s.request("GET", "/")).status, 200);
        const r = await s.request("GET", "/nope");
        assert.equal(r.status, 404);
        assert.deepEqual(r.body, { error: "Not found" });
    });

    test("GET /api-docs/ отдаёт Swagger UI", async () => {
        assert.equal((await s.request("GET", "/api-docs/")).status, 200);
    });
});
