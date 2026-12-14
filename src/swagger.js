const bearer = [{ bearerAuth: [] }];
const idParam = (name) => ({ name, in: "path", required: true, schema: { type: "integer" } });
const listParams = [
    { name: "sort", in: "query", schema: { type: "string", enum: ["asc", "desc"] }, description: "Сортировка по title" },
    { name: "filter", in: "query", schema: { type: "string" }, description: "Подстрока в title" },
    { name: "page", in: "query", schema: { type: "integer", minimum: 1 }, description: "Страница (по 21 элементу)" },
];
const body = (props, required = []) => ({
    required: true,
    content: { "application/json": { schema: { type: "object", properties: props, required } } },
});
const op = (summary, extra = {}) => ({ summary, responses: { 200: { description: "OK" } }, ...extra });

export const swaggerSpec = {
    openapi: "3.0.3",
    info: { title: "Kimon API", version: "1.0.0", description: "API для сайта о настольных играх" },
    components: { securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } } },
    paths: {
        "/auth/register": { post: op("Регистрация", { requestBody: body({ username: { type: "string" }, email: { type: "string" }, password: { type: "string" } }, ["username", "email", "password"]) }) },
        "/auth/login": { post: op("Вход", { requestBody: body({ email: { type: "string" }, password: { type: "string" } }, ["email", "password"]) }) },
        "/auth/refresh": { get: op("Обновление токенов", { requestBody: body({ refresh_token: { type: "string" } }, ["refresh_token"]) }) },
        "/me": { get: op("Данные о текущем пользователе", { security: bearer }) },
        "/users/{id}": { get: op("Профиль пользователя", { parameters: [idParam("id")] }) },
        "/games": { get: op("Список настолок", { parameters: listParams }) },
        "/games/{id}": { get: op("Одна настолка", { parameters: [idParam("id")] }) },
        "/collections": {
            get: op("Список публичных коллекций", { parameters: listParams }),
            post: op("Создание коллекции", { security: bearer, requestBody: body({ title: { type: "string" }, description: { type: "string" } }, ["title"]) }),
        },
        "/collections/{id}": {
            get: op("Одна коллекция (токен необязателен; private — только владельцу/admin)", { parameters: [idParam("id")] }),
            patch: op("Изменение коллекции", { security: bearer, parameters: [idParam("id")], requestBody: body({ title: { type: "string" }, description: { type: "string", nullable: true } }) }),
            delete: op("Удаление коллекции", { security: bearer, parameters: [idParam("id")] }),
        },
        "/collections/{collection_id}/games": {
            post: op("Добавление игры в коллекцию", { security: bearer, parameters: [idParam("collection_id")], requestBody: body({ game_id: { type: "integer" }, rating: { type: "integer", minimum: 1, maximum: 5, nullable: true }, status: { type: "string", enum: ["not_purchased", "not_played", "played"], nullable: true } }, ["game_id"]) }),
        },
        "/collections/{collection_id}/games/{game_id}": {
            patch: op("Изменение оценки/статуса игры в коллекции", { security: bearer, parameters: [idParam("collection_id"), idParam("game_id")], requestBody: body({ rating: { type: "integer", minimum: 1, maximum: 5, nullable: true }, status: { type: "string", enum: ["not_purchased", "not_played", "played"], nullable: true } }) }),
            delete: op("Удаление игры из коллекции", { security: bearer, parameters: [idParam("collection_id"), idParam("game_id")] }),
        },
    },
};
