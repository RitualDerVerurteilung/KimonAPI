import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { HttpError, parseId, parseListQuery, paginated } from "../../src/utils/http.js";

const isBadRequest = (msg) => (e) => e instanceof HttpError && e.status === 400 && (!msg || e.message === msg);

describe("HttpError", () => {
    test("хранит статус и сообщение", () => {
        const e = new HttpError(404, "nope");
        assert.ok(e instanceof Error);
        assert.equal(e.status, 404);
        assert.equal(e.message, "nope");
    });
});

describe("parseId", () => {
    test("принимает положительные целые (число и строка)", () => {
        assert.equal(parseId("5"), 5);
        assert.equal(parseId(12), 12);
        assert.equal(parseId("2147483647"), 2147483647);
    });

    for (const bad of ["0", "-1", "abc", "1.5", "", undefined, null, 0, -3, 1.5, 2147483648, "2147483648", "1e3", " 1"]) {
        test(`отклоняет ${JSON.stringify(bad)}`, () => {
            assert.throws(() => parseId(bad), isBadRequest());
        });
    }

    test("имя параметра попадает в сообщение", () => {
        assert.throws(() => parseId("x", "game_id"), isBadRequest("Invalid game_id"));
        assert.throws(() => parseId("x"), isBadRequest("Invalid id"));
    });
});

describe("parseListQuery", () => {
    test("значения по умолчанию: asc, без фильтра, страница 1, 21 на страницу", () => {
        assert.deepEqual(parseListQuery({}), { sort: "asc", filter: null, page: 1, limit: 21, offset: 0 });
    });

    test("offset = (page - 1) * 21", () => {
        assert.equal(parseListQuery({ page: "3" }).offset, 42);
    });

    test("sort регистронезависимый, фильтр обрезается по краям", () => {
        const q = parseListQuery({ sort: "DESC", filter: "  catan " });
        assert.equal(q.sort, "desc");
        assert.equal(q.filter, "catan");
    });

    test("пустой или нестроковый filter -> null", () => {
        assert.equal(parseListQuery({ filter: "   " }).filter, null);
        assert.equal(parseListQuery({ filter: ["a", "b"] }).filter, null);
    });

    test("неверный sort -> 400", () => {
        assert.throws(() => parseListQuery({ sort: "title" }), isBadRequest("sort must be 'asc' or 'desc'"));
    });

    for (const bad of ["0", "-1", "abc", "1.5", "", "1000001"]) {
        test(`неверный page ${JSON.stringify(bad)} -> 400`, () => {
            assert.throws(() => parseListQuery({ page: bad }), isBadRequest("page must be a positive integer"));
        });
    }
});

describe("paginated", () => {
    test("собирает ответ с total_pages (округление вверх)", () => {
        assert.deepEqual(paginated([1, 2], 22, { page: 2, limit: 21 }), {
            data: [1, 2], page: 2, limit: 21, total: 22, total_pages: 2,
        });
    });

    test("пустой результат -> 0 страниц", () => {
        assert.equal(paginated([], 0, { page: 1, limit: 21 }).total_pages, 0);
    });

    test("ровно одна полная страница -> 1", () => {
        assert.equal(paginated([], 21, { page: 1, limit: 21 }).total_pages, 1);
    });
});
