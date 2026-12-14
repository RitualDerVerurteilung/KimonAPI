import { test, describe, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { Repository } from "../../src/db/dbQueries.js";
import { pool } from "../../src/db/connection.js";

// pool.query подменяется — реальная БД не нужна. Проверяем SQL и параметры.
let query;
const respond = (result) => { query = mock.method(pool, "query", async () => result); };
const sql = () => query.mock.calls[0].arguments[0].replace(/\s+/g, " ");
const params = () => query.mock.calls[0].arguments[1];

afterEach(() => mock.restoreAll());

describe("Repository: пользователи", () => {
    test("registerUser вставляет и возвращает пользователя без хэша", async () => {
        const row = { id: 1, username: "a", email: "a@x.io", user_role: "user" };
        respond({ rows: [row] });
        assert.deepEqual(await Repository.registerUser("a", "a@x.io", "HASH"), row);
        assert.match(sql(), /INSERT INTO app_user/);
        assert.match(sql(), /RETURNING id, username, email, user_role/);
        assert.deepEqual(params(), ["a", "a@x.io", "HASH"]);
    });

    test("getUserByEmail возвращает строку (с password_hash) или null", async () => {
        respond({ rows: [{ id: 1, password_hash: "h" }] });
        assert.equal((await Repository.getUserByEmail("a@x.io")).password_hash, "h");
        assert.match(sql(), /WHERE email = \$1/);
        assert.deepEqual(params(), ["a@x.io"]);
        mock.restoreAll();
        respond({ rows: [] });
        assert.equal(await Repository.getUserByEmail("none@x.io"), null);
    });

    test("getUserById не выбирает password_hash; null если нет", async () => {
        respond({ rows: [{ id: 2 }] });
        assert.deepEqual(await Repository.getUserById(2), { id: 2 });
        assert.doesNotMatch(sql(), /password_hash/);
        assert.deepEqual(params(), [2]);
        mock.restoreAll();
        respond({ rows: [] });
        assert.equal(await Repository.getUserById(2), null);
    });

    test("getPublicUserById не выбирает email и считает публичные коллекции", async () => {
        respond({ rows: [{ id: 3, username: "u", public_collections_count: 2 }] });
        assert.equal((await Repository.getPublicUserById(3)).public_collections_count, 2);
        assert.doesNotMatch(sql(), /email|password_hash/);
        assert.match(sql(), /visibility = 'public'/);
        mock.restoreAll();
        respond({ rows: [] });
        assert.equal(await Repository.getPublicUserById(3), null);
    });
});

describe("Repository: настолки", () => {
    test("getGames: сортировка, LIMIT/OFFSET, без фильтра -> null", async () => {
        respond({ rows: [{ id: 1 }] });
        assert.deepEqual(await Repository.getGames({ filter: null, sort: "asc", limit: 21, offset: 0 }), [{ id: 1 }]);
        assert.match(sql(), /ORDER BY bg\.title ASC, bg\.id/);
        assert.match(sql(), /LIMIT \$2 OFFSET \$3/);
        assert.deepEqual(params(), [null, 21, 0]);
    });

    test("getGames: desc и фильтр экранирует % _ \\", async () => {
        respond({ rows: [] });
        await Repository.getGames({ filter: "50%_a\\", sort: "desc", limit: 21, offset: 42 });
        assert.match(sql(), /ORDER BY bg\.title DESC/);
        assert.match(sql(), /bg\.title ILIKE \$1/);
        assert.deepEqual(params(), ["%50\\%\\_a\\\\%", 21, 42]);
    });

    test("getGames: произвольный sort не попадает в SQL (защита от инъекции)", async () => {
        respond({ rows: [] });
        await Repository.getGames({ filter: null, sort: "asc; DROP TABLE board_game", limit: 21, offset: 0 });
        assert.doesNotMatch(sql(), /DROP/);
        assert.match(sql(), /ASC/);
    });

    test("countGames возвращает число", async () => {
        respond({ rows: [{ total: 25 }] });
        assert.equal(await Repository.countGames({ filter: "x" }), 25);
        assert.deepEqual(params(), ["%x%"]);
    });

    test("getGameById возвращает игру или null", async () => {
        respond({ rows: [{ id: 1, genres: [] }] });
        assert.equal((await Repository.getGameById(1)).id, 1);
        assert.match(sql(), /FROM board_game bg WHERE bg\.id = \$1/);
        mock.restoreAll();
        respond({ rows: [] });
        assert.equal(await Repository.getGameById(1), null);
    });
});

describe("Repository: коллекции", () => {
    test("getCollections берёт только public", async () => {
        respond({ rows: [{ id: 1 }] });
        assert.equal((await Repository.getCollections({ filter: "a", sort: "desc", limit: 21, offset: 21 })).length, 1);
        assert.match(sql(), /c\.visibility = 'public'/);
        assert.match(sql(), /ORDER BY c\.title DESC/);
        assert.deepEqual(params(), ["%a%", 21, 21]);
    });

    test("countCollections считает только public", async () => {
        respond({ rows: [{ total: 3 }] });
        assert.equal(await Repository.countCollections({ filter: null }), 3);
        assert.match(sql(), /visibility = 'public'/);
        assert.deepEqual(params(), [null]);
    });

    test("getCollectionById: найдено / null", async () => {
        respond({ rows: [{ id: 5, user_id: 1 }] });
        assert.equal((await Repository.getCollectionById(5)).user_id, 1);
        assert.deepEqual(params(), [5]);
        mock.restoreAll();
        respond({ rows: [] });
        assert.equal(await Repository.getCollectionById(5), null);
    });

    test("getCollectionGames возвращает игры коллекции", async () => {
        respond({ rows: [{ game_id: 1 }, { game_id: 2 }] });
        assert.equal((await Repository.getCollectionGames(9)).length, 2);
        assert.match(sql(), /JOIN board_game/);
        assert.deepEqual(params(), [9]);
    });

    test("createCollection: параметры в порядке (title, description, user_id)", async () => {
        respond({ rows: [{ id: 1 }] });
        assert.deepEqual(await Repository.createCollection(7, "T", "D"), { id: 1 });
        assert.match(sql(), /INSERT INTO collection/);
        assert.deepEqual(params(), ["T", "D", 7]);
    });

    test("updateCollection обновляет только переданные поля", async () => {
        respond({ rows: [{ id: 1 }] });
        await Repository.updateCollection(1, { title: "N" });
        assert.match(sql(), /SET title = \$1 WHERE id = \$2/);
        assert.deepEqual(params(), ["N", 1]);
        mock.restoreAll();

        respond({ rows: [{ id: 1 }] });
        await Repository.updateCollection(1, { title: "N", description: null });
        assert.match(sql(), /SET title = \$1, description = \$2 WHERE id = \$3/);
        assert.deepEqual(params(), ["N", null, 1]);
    });

    test("updateCollection: нет строки -> null", async () => {
        respond({ rows: [] });
        assert.equal(await Repository.updateCollection(1, { title: "N" }), null);
    });

    test("deleteCollection: true если удалено, false если нет", async () => {
        respond({ rowCount: 1 });
        assert.equal(await Repository.deleteCollection(1), true);
        assert.deepEqual(params(), [1]);
        mock.restoreAll();
        respond({ rowCount: 0 });
        assert.equal(await Repository.deleteCollection(1), false);
    });
});

describe("Repository: игры в коллекции", () => {
    test("addGameToCollection", async () => {
        respond({ rows: [{ collection_id: 1, game_id: 2, rating: 5, status: "played" }] });
        assert.equal((await Repository.addGameToCollection(1, 2, 5, "played")).game_id, 2);
        assert.match(sql(), /INSERT INTO collection_board_game/);
        assert.deepEqual(params(), [1, 2, 5, "played"]);
    });

    test("updateCollectionGame: только переданные поля; rating=null допустим", async () => {
        respond({ rows: [{ game_id: 2 }] });
        await Repository.updateCollectionGame(1, 2, { rating: null });
        assert.match(sql(), /SET rating = \$1 WHERE collection_id = \$2 AND board_game_id = \$3/);
        assert.deepEqual(params(), [null, 1, 2]);
        mock.restoreAll();

        respond({ rows: [{ game_id: 2 }] });
        await Repository.updateCollectionGame(1, 2, { rating: 3, status: "played" });
        assert.match(sql(), /SET rating = \$1, status = \$2 WHERE collection_id = \$3 AND board_game_id = \$4/);
        assert.deepEqual(params(), [3, "played", 1, 2]);
    });

    test("updateCollectionGame: нет строки -> null", async () => {
        respond({ rows: [] });
        assert.equal(await Repository.updateCollectionGame(1, 2, { rating: 1 }), null);
    });

    test("removeGameFromCollection: true / false", async () => {
        respond({ rowCount: 1 });
        assert.equal(await Repository.removeGameFromCollection(1, 2), true);
        assert.deepEqual(params(), [1, 2]);
        mock.restoreAll();
        respond({ rowCount: 0 });
        assert.equal(await Repository.removeGameFromCollection(1, 2), false);
    });
});
