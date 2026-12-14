import bcrypt from "bcryptjs";

export const pwCrypt = {
    hash: async (password) => {
        const hash = await bcrypt.hash(password, 10);

        return hash;
    },

    check: async (inputPassword, hashPassword) => {
        // Добавить получение хэша из бд. Придётся добавить userId в аргументы функции
        return await bcrypt.compare(inputPassword, hashPassword);
    }
}