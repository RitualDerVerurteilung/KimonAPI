import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { tokens } from "../../src/utils/jwt.js";
import { config } from "../../src/config.js";
import { signWith } from "../helpers.js";

const user = { id: 7, user_role: "publisher" };

describe("tokens", () => {
    test("signAccess кладёт id (sub) и роль, verifyAccess их возвращает", () => {
        const payload = tokens.verifyAccess(tokens.signAccess(user));
        assert.equal(payload.sub, 7);
        assert.equal(payload.role, "publisher");
        assert.ok(payload.exp > payload.iat);
    });

    test("signRefresh кладёт только id, verifyRefresh его возвращает", () => {
        const payload = tokens.verifyRefresh(tokens.signRefresh(user));
        assert.equal(payload.sub, 7);
        assert.equal(payload.role, undefined);
    });

    test("access и refresh подписаны разными секретами и не взаимозаменяемы", () => {
        assert.throws(() => tokens.verifyAccess(tokens.signRefresh(user)), { name: "JsonWebTokenError" });
        assert.throws(() => tokens.verifyRefresh(tokens.signAccess(user)), { name: "JsonWebTokenError" });
    });

    test("verifyAccess отклоняет мусор и токен с чужой подписью", () => {
        assert.throws(() => tokens.verifyAccess("garbage"), { name: "JsonWebTokenError" });
        assert.throws(() => tokens.verifyAccess(signWith({ sub: 1 }, "other-secret")), { name: "JsonWebTokenError" });
    });

    test("verifyAccess / verifyRefresh отклоняют просроченные токены", () => {
        const a = signWith({ sub: 1 }, config.accessSecret, { expiresIn: -10 });
        const r = signWith({ sub: 1 }, config.refreshSecret, { expiresIn: -10 });
        assert.throws(() => tokens.verifyAccess(a), { name: "TokenExpiredError" });
        assert.throws(() => tokens.verifyRefresh(r), { name: "TokenExpiredError" });
    });
});
