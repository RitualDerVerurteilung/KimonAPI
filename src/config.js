import 'dotenv/config';

export const config = {
    port: Number(process.env.PORT) || 3000,

    accessSecret: process.env.JWT_ACCESS_SECRET || "ACCESS_KIMON_SECRET",
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "30m",

    refreshSecret: process.env.JWT_REFRESH_SECRET || "REFRESH_KIMON_SECRET",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",

    // Количество настолок/коллекций на одной странице (оффсетная пагинация)
    pageSize: 21,
};

// Роли пользователей (enum role_type в БД)
export const ROLES = {
    USER: "user",
    PUBLISHER: "publisher",
    ADMIN: "admin",
};

export const GAME_STATUSES = ["not_purchased", "not_played", "played"];
