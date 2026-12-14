import { app } from "./createApp.js";
import { config } from "./config.js";

app.listen(config.port, () => {
    console.log(`Сервер запущен на http://localhost:${config.port}`);
    console.log(`Swagger UI доступен по адресу http://localhost:${config.port}/api-docs`);
});
