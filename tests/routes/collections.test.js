import { test, describe, before, after, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { startServer, tokenFor } from "../helpers.js";
import { Repository } from "../../src/db/dbQueries.js";

let s;
before(async () => { s = await startServer(); });
after(async () => { await s.close(); });
afterEach(() => { mock.restoreAll(); mock.method(console, "log", () => {}); });

const OWNER = 1, OTHER = 2, ADMIN = 3;
const owner = tokenFor(OWNER, "user");
const other = tokenFor(OTHER, "user");
const admin = tokenFor(ADMIN, "admin");
const publisher = tokenFor(OTHER, "publisher");

const col = (over = {}) => ({ id: 10, title: "Mine", description: "d", visibility: "public", user_id: OWNER, owner_username: "alice", ...over });
const stubCollection = (c = col()) => mock.method(Repository, "getCollectionById", async () => c);

describe("GET /collections", () => {
    test("200: список с пагинацией по 21, токен не нужен", async () => {
        const list = mock.method(Repository, "getCollections", async () => [col()]);
        mock.method(Repository, "countCollections", async () => 40);
        const r = await s.request("GET", "/collections?sort=desc&filter=mi&page=2");
        assert.equal(r.status, 200);
        assert.equal(r.body.total_pages, 2);
        assert.equal(r.body.data.length, 1);
        assert.deepEqual(list.mock.calls[0].arguments[0], { sort: "desc", filter: "mi", page: 2, limit: 21, offset: 21 });
    });

    test("400: неверные параметры", async () => {
        assert.equal((await s.request("GET", "/collections?sort=zzz")).status, 400);
        assert.equal((await s.request("GET", "/collections?page=-1")).status, 400);
    });
});

describe("GET /collections/:id", () => {
    const games = [{ game_id: 1, rating: 5, status: "played", title: "Catan" }];

    test("200: публичная коллекция с играми, без токена", async () => {
        stubCollection();
        mock.method(Repository, "getCollectionGames", async () => games);
        const r = await s.request("GET", "/collections/10");
        assert.equal(r.status, 200);
        assert.deepEqual(r.body.games, games);
        assert.equal(r.body.title, "Mine");
    });

    test("200: unlisted доступна по ссылке", async () => {
        stubCollection(col({ visibility: "unlisted" }));
        mock.method(Repository, "getCollectionGames", async () => []);
        assert.equal((await s.request("GET", "/collections/10")).status, 200);
    });

    test("404: private анониму и чужому пользователю", async () => {
        stubCollection(col({ visibility: "private" }));
        mock.method(Repository, "getCollectionGames", async () => []);
        assert.equal((await s.request("GET", "/collections/10")).status, 404);
        assert.equal((await s.request("GET", "/collections/10", { token: other })).status, 404);
    });

    test("200: private владельцу и admin", async () => {
        stubCollection(col({ visibility: "private" }));
        mock.method(Repository, "getCollectionGames", async () => []);
        assert.equal((await s.request("GET", "/collections/10", { token: owner })).status, 200);
        assert.equal((await s.request("GET", "/collections/10", { token: admin })).status, 200);
    });

    test("401: невалидный токен (даже на публичной)", async () => {
        stubCollection();
        assert.equal((await s.request("GET", "/collections/10", { token: "bad" })).status, 401);
    });

    test("404 нет коллекции; 400 некорректный id", async () => {
        mock.method(Repository, "getCollectionById", async () => null);
        assert.equal((await s.request("GET", "/collections/10")).status, 404);
        assert.equal((await s.request("GET", "/collections/abc")).status, 400);
    });
});

describe("POST /collections", () => {
    test("201: создаёт от имени пользователя из токена; роль publisher тоже допустима", async () => {
        const create = mock.method(Repository, "createCollection", async (uid, title, description) => col({ user_id: uid, title, description }));
        const r = await s.request("POST", "/collections", { token: publisher, body: { title: "  New ", description: "Desc" } });
        assert.equal(r.status, 201);
        assert.deepEqual(create.mock.calls[0].arguments, [OTHER, "New", "Desc"]);
    });

    test("201: description необязателен -> null", async () => {
        const create = mock.method(Repository, "createCollection", async () => col());
        assert.equal((await s.request("POST", "/collections", { token: owner, body: { title: "T" } })).status, 201);
        assert.deepEqual(create.mock.calls[0].arguments, [OWNER, "T", null]);
    });

    test("401 без токена; 403 при неизвестной роли", async () => {
        assert.equal((await s.request("POST", "/collections", { body: { title: "T" } })).status, 401);
        assert.equal((await s.request("POST", "/collections", { token: tokenFor(1, "guest"), body: { title: "T" } })).status, 403);
    });

    test("400: пустой/длинный/нестроковый title, пустое description", async () => {
        const create = mock.method(Repository, "createCollection", async () => col());
        for (const body of [{}, { title: "  " }, { title: "x".repeat(256) }, { title: 5 }, { title: "T", description: "  " }, { title: "T", description: 5 }]) {
            assert.equal((await s.request("POST", "/collections", { token: owner, body })).status, 400);
        }
        assert.equal(create.mock.callCount(), 0);
    });
});

describe("PATCH /collections/:id", () => {
    test("200: владелец меняет название и описание", async () => {
        stubCollection();
        const upd = mock.method(Repository, "updateCollection", async (id, f) => col(f));
        const r = await s.request("PATCH", "/collections/10", { token: owner, body: { title: " N ", description: "D" } });
        assert.equal(r.status, 200);
        assert.deepEqual(upd.mock.calls[0].arguments, [10, { title: "N", description: "D" }]);
    });

    test("200: только description = null очищает описание", async () => {
        stubCollection();
        const upd = mock.method(Repository, "updateCollection", async (id, f) => col(f));
        assert.equal((await s.request("PATCH", "/collections/10", { token: owner, body: { description: null } })).status, 200);
        assert.deepEqual(upd.mock.calls[0].arguments[1], { description: null });
    });

    test("200: admin меняет чужую коллекцию", async () => {
        stubCollection();
        mock.method(Repository, "updateCollection", async (id, f) => col(f));
        assert.equal((await s.request("PATCH", "/collections/10", { token: admin, body: { title: "A" } })).status, 200);
    });

    test("403: чужая коллекция; 401: без токена", async () => {
        stubCollection();
        const upd = mock.method(Repository, "updateCollection", async () => col());
        assert.equal((await s.request("PATCH", "/collections/10", { token: other, body: { title: "A" } })).status, 403);
        assert.equal((await s.request("PATCH", "/collections/10", { body: { title: "A" } })).status, 401);
        assert.equal(upd.mock.callCount(), 0);
    });

    test("400: пустое тело / невалидные поля; 404: нет коллекции", async () => {
        stubCollection();
        assert.equal((await s.request("PATCH", "/collections/10", { token: owner, body: {} })).status, 400);
        assert.equal((await s.request("PATCH", "/collections/10", { token: owner, body: { title: "" } })).status, 400);
        assert.equal((await s.request("PATCH", "/collections/abc", { token: owner, body: { title: "A" } })).status, 400);
        mock.restoreAll();
        mock.method(Repository, "getCollectionById", async () => null);
        assert.equal((await s.request("PATCH", "/collections/10", { token: owner, body: { title: "A" } })).status, 404);
    });
});

describe("DELETE /collections/:id", () => {
    test("204: владелец и admin", async () => {
        stubCollection();
        const del = mock.method(Repository, "deleteCollection", async () => true);
        assert.equal((await s.request("DELETE", "/collections/10", { token: owner })).status, 204);
        assert.equal((await s.request("DELETE", "/collections/10", { token: admin })).status, 204);
        assert.deepEqual(del.mock.calls[0].arguments, [10]);
    });

    test("403 чужому, 401 без токена, 404 нет коллекции", async () => {
        stubCollection();
        const del = mock.method(Repository, "deleteCollection", async () => true);
        assert.equal((await s.request("DELETE", "/collections/10", { token: other })).status, 403);
        assert.equal((await s.request("DELETE", "/collections/10")).status, 401);
        assert.equal(del.mock.callCount(), 0);
        mock.restoreAll();
        mock.method(Repository, "getCollectionById", async () => null);
        assert.equal((await s.request("DELETE", "/collections/10", { token: owner })).status, 404);
    });
});

describe("POST /collections/:collection_id/games", () => {
    const stubOk = () => {
        stubCollection();
        mock.method(Repository, "getGameById", async (id) => ({ id }));
        return mock.method(Repository, "addGameToCollection", async (c, g, rating, status) => ({ collection_id: c, game_id: g, rating, status }));
    };

    test("201: добавляет игру с оценкой и статусом", async () => {
        const add = stubOk();
        const r = await s.request("POST", "/collections/10/games", { token: owner, body: { game_id: 4, rating: 5, status: "played" } });
        assert.equal(r.status, 201);
        assert.deepEqual(add.mock.calls[0].arguments, [10, 4, 5, "played"]);
    });

    test("201: rating/status необязательны -> null; опечатка raiting принимается", async () => {
        const add = stubOk();
        await s.request("POST", "/collections/10/games", { token: owner, body: { game_id: 4 } });
        assert.deepEqual(add.mock.calls[0].arguments, [10, 4, null, null]);
        await s.request("POST", "/collections/10/games", { token: owner, body: { game_id: 4, raiting: 3 } });
        assert.equal(add.mock.calls[1].arguments[2], 3);
    });

    test("400: нет game_id, плохой rating или status", async () => {
        const add = stubOk();
        for (const body of [{}, { game_id: "x" }, { game_id: 1, rating: 0 }, { game_id: 1, rating: 6 }, { game_id: 1, rating: 2.5 }, { game_id: 1, rating: "3" }, { game_id: 1, status: "bad" }]) {
            assert.equal((await s.request("POST", "/collections/10/games", { token: owner, body })).status, 400);
        }
        assert.equal(add.mock.callCount(), 0);
    });

    test("401 без токена; 403 чужая; admin может", async () => {
        stubOk();
        assert.equal((await s.request("POST", "/collections/10/games", { body: { game_id: 1 } })).status, 401);
        assert.equal((await s.request("POST", "/collections/10/games", { token: other, body: { game_id: 1 } })).status, 403);
        assert.equal((await s.request("POST", "/collections/10/games", { token: admin, body: { game_id: 1 } })).status, 201);
    });

    test("404: нет коллекции или игры", async () => {
        stubOk();
        mock.method(Repository, "getGameById", async () => null);
        assert.equal((await s.request("POST", "/collections/10/games", { token: owner, body: { game_id: 99 } })).status, 404);
        mock.restoreAll();
        mock.method(Repository, "getCollectionById", async () => null);
        assert.equal((await s.request("POST", "/collections/10/games", { token: owner, body: { game_id: 1 } })).status, 404);
    });

    test("409: игра уже в коллекции; прочие ошибки БД -> 500", async () => {
        stubCollection();
        mock.method(Repository, "getGameById", async (id) => ({ id }));
        mock.method(Repository, "addGameToCollection", async () => { throw Object.assign(new Error("dup"), { code: "23505" }); });
        assert.equal((await s.request("POST", "/collections/10/games", { token: owner, body: { game_id: 1 } })).status, 409);
        mock.restoreAll();
        mock.method(console, "error", () => {});
        stubCollection();
        mock.method(Repository, "getGameById", async (id) => ({ id }));
        mock.method(Repository, "addGameToCollection", async () => { throw new Error("boom"); });
        assert.equal((await s.request("POST", "/collections/10/games", { token: owner, body: { game_id: 1 } })).status, 500);
    });
});

describe("PATCH /collections/:collection_id/games/:game_id", () => {
    test("200: меняет оценку и статус", async () => {
        stubCollection();
        const upd = mock.method(Repository, "updateCollectionGame", async (c, g, f) => ({ collection_id: c, game_id: g, ...f }));
        const r = await s.request("PATCH", "/collections/10/games/4", { token: owner, body: { rating: 2, status: "not_played" } });
        assert.equal(r.status, 200);
        assert.deepEqual(upd.mock.calls[0].arguments, [10, 4, { rating: 2, status: "not_played" }]);
    });

    test("200: rating = null снимает оценку; raiting тоже работает", async () => {
        stubCollection();
        const upd = mock.method(Repository, "updateCollectionGame", async (c, g, f) => ({ ...f }));
        await s.request("PATCH", "/collections/10/games/4", { token: owner, body: { rating: null } });
        assert.deepEqual(upd.mock.calls[0].arguments[2], { rating: null });
        await s.request("PATCH", "/collections/10/games/4", { token: owner, body: { raiting: 4 } });
        assert.deepEqual(upd.mock.calls[1].arguments[2], { rating: 4 });
    });

    test("400: пустое тело, плохие значения, некорректные id", async () => {
        stubCollection();
        const upd = mock.method(Repository, "updateCollectionGame", async () => ({}));
        for (const [path, body] of [["10/games/4", {}], ["10/games/4", { rating: 9 }], ["10/games/4", { status: "x" }], ["10/games/abc", { rating: 1 }], ["abc/games/4", { rating: 1 }]]) {
            assert.equal((await s.request("PATCH", `/collections/${path}`, { token: owner, body })).status, 400);
        }
        assert.equal(upd.mock.callCount(), 0);
    });

    test("401 / 403 / admin ok", async () => {
        stubCollection();
        mock.method(Repository, "updateCollectionGame", async () => ({ game_id: 4 }));
        assert.equal((await s.request("PATCH", "/collections/10/games/4", { body: { rating: 1 } })).status, 401);
        assert.equal((await s.request("PATCH", "/collections/10/games/4", { token: other, body: { rating: 1 } })).status, 403);
        assert.equal((await s.request("PATCH", "/collections/10/games/4", { token: admin, body: { rating: 1 } })).status, 200);
    });

    test("404: коллекции нет / игры нет в коллекции", async () => {
        stubCollection();
        mock.method(Repository, "updateCollectionGame", async () => null);
        assert.equal((await s.request("PATCH", "/collections/10/games/4", { token: owner, body: { rating: 1 } })).status, 404);
        mock.restoreAll();
        mock.method(Repository, "getCollectionById", async () => null);
        assert.equal((await s.request("PATCH", "/collections/10/games/4", { token: owner, body: { rating: 1 } })).status, 404);
    });
});

describe("DELETE /collections/:collection_id/games/:game_id", () => {
    test("204: владелец и admin", async () => {
        stubCollection();
        const rm = mock.method(Repository, "removeGameFromCollection", async () => true);
        assert.equal((await s.request("DELETE", "/collections/10/games/4", { token: owner })).status, 204);
        assert.equal((await s.request("DELETE", "/collections/10/games/4", { token: admin })).status, 204);
        assert.deepEqual(rm.mock.calls[0].arguments, [10, 4]);
    });

    test("401 / 403 / 400", async () => {
        stubCollection();
        const rm = mock.method(Repository, "removeGameFromCollection", async () => true);
        assert.equal((await s.request("DELETE", "/collections/10/games/4")).status, 401);
        assert.equal((await s.request("DELETE", "/collections/10/games/4", { token: other })).status, 403);
        assert.equal((await s.request("DELETE", "/collections/10/games/abc", { token: owner })).status, 400);
        assert.equal(rm.mock.callCount(), 0);
    });

    test("404: коллекции нет / игры нет в коллекции", async () => {
        stubCollection();
        mock.method(Repository, "removeGameFromCollection", async () => false);
        assert.equal((await s.request("DELETE", "/collections/10/games/4", { token: owner })).status, 404);
        mock.restoreAll();
        mock.method(Repository, "getCollectionById", async () => null);
        assert.equal((await s.request("DELETE", "/collections/10/games/4", { token: owner })).status, 404);
    });
});
