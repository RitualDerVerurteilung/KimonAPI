import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { authMiddleware, optionalAuthMiddleware } from "../../src/middleware/authMiddleware.js";
import { roleMiddleware } from "../../src/middleware/roleMiddleware.js";
import { signWith, tokenFor } from "../helpers.js";
import { config } from "../../src/config.js";

// Минимальные заглушки req/res
const run = (mw, { headers = {}, user } = {}) => {
    const req = { headers, user };
    const out = { nextCalled: false, status: null, body: null };
    const res = {
        status(s) { out.status = s; return this; },
        json(b) { out.body = b; return this; },
    };
    mw(req, res, () => { out.nextCalled = true; });
    return { req, ...out };
};

describe("authMiddleware", () => {
    test("нет заголовка -> 401", () => {
        const r = run(authMiddleware);
        assert.equal(r.status, 401);
        assert.equal(r.body.error, "Authorization token required");
        assert.equal(r.nextCalled, false);
    });

    test("не Bearer-схема или пустой токен -> 401", () => {
        assert.equal(run(authMiddleware, { headers: { authorization: `Basic ${tokenFor()}` } }).status, 401);
        assert.equal(run(authMiddleware, { headers: { authorization: "Bearer" } }).status, 401);
    });

    test("мусорный токен -> 401 Invalid token", () => {
        const r = run(authMiddleware, { headers: { authorization: "Bearer zzz" } });
        assert.equal(r.status, 401);
        assert.equal(r.body.error, "Invalid token");
    });

    test("просроченный токен -> 401 Token expired", () => {
        const t = signWith({ sub: 1, role: "user" }, config.accessSecret, { expiresIn: -5 });
        const r = run(authMiddleware, { headers: { authorization: `Bearer ${t}` } });
        assert.equal(r.status, 401);
        assert.equal(r.body.error, "Token expired");
    });

    test("валидный токен -> next() и req.user = {id, role}", () => {
        const r = run(authMiddleware, { headers: { authorization: `Bearer ${tokenFor(42, "admin")}` } });
        assert.equal(r.nextCalled, true);
        assert.equal(r.status, null);
        assert.deepEqual(r.req.user, { id: 42, role: "admin" });
    });
});

describe("optionalAuthMiddleware", () => {
    test("без заголовка пропускает без req.user", () => {
        const r = run(optionalAuthMiddleware);
        assert.equal(r.nextCalled, true);
        assert.equal(r.req.user, undefined);
    });

    test("с валидным токеном заполняет req.user", () => {
        const r = run(optionalAuthMiddleware, { headers: { authorization: `Bearer ${tokenFor(3)}` } });
        assert.equal(r.nextCalled, true);
        assert.equal(r.req.user.id, 3);
    });

    test("с невалидным токеном -> 401", () => {
        const r = run(optionalAuthMiddleware, { headers: { authorization: "Bearer bad" } });
        assert.equal(r.status, 401);
        assert.equal(r.nextCalled, false);
    });
});

describe("roleMiddleware", () => {
    test("нет req.user -> 401", () => {
        const r = run(roleMiddleware("admin"));
        assert.equal(r.status, 401);
        assert.equal(r.nextCalled, false);
    });

    test("роль не из списка -> 403", () => {
        const r = run(roleMiddleware("admin", "publisher"), { user: { id: 1, role: "user" } });
        assert.equal(r.status, 403);
        assert.equal(r.nextCalled, false);
    });

    test("роль из списка -> next()", () => {
        for (const role of ["admin", "publisher"]) {
            const r = run(roleMiddleware("admin", "publisher"), { user: { id: 1, role } });
            assert.equal(r.nextCalled, true);
            assert.equal(r.status, null);
        }
    });
});
