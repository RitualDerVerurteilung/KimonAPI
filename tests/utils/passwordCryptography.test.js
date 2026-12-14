import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { pwCrypt } from "../../src/utils/passwordCryptography.js";

describe("pwCrypt", () => {
    test("hash возвращает bcrypt-хэш длиной 60 (под varchar(60))", async () => {
        const hash = await pwCrypt.hash("secret1");
        assert.equal(hash.length, 60);
        assert.match(hash, /^\$2[aby]\$10\$/);
        assert.notEqual(hash, "secret1");
    });

    test("hash одного пароля каждый раз разный (соль)", async () => {
        assert.notEqual(await pwCrypt.hash("same"), await pwCrypt.hash("same"));
    });

    test("check: верный пароль -> true", async () => {
        const hash = await pwCrypt.hash("testik");
        assert.equal(await pwCrypt.check("testik", hash), true);
    });

    test("check: неверный пароль -> false", async () => {
        const hash = await pwCrypt.hash("testik");
        assert.equal(await pwCrypt.check("pip", hash), false);
        assert.equal(await pwCrypt.check("", hash), false);
    });
});
