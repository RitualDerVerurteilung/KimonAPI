import { pool } from "./connection.js";

// Экранирование спецсимволов LIKE, чтобы фильтр искал подстроку буквально
const likePattern = (s) => `%${String(s).replace(/[\\%_]/g, "\\$&")}%`;
const direction = (sort) => (sort === "desc" ? "DESC" : "ASC");

const GAME_GENRES_SQL = `
    COALESCE((
        SELECT json_agg(json_build_object('id', g.id, 'title', g.title) ORDER BY g.title)
        FROM board_game_genre bgg
        JOIN genre g ON g.id = bgg.genre_id
        WHERE bgg.board_game_id = bg.id
    ), '[]'::json) AS genres`;

export const Repository = {
    // ---------- Пользователи ----------
    registerUser: async (username, email, password_hash) => {
        const query = `
            INSERT INTO app_user (username, email, password_hash)
            VALUES ($1, $2, $3)
            RETURNING id, username, email, user_role;`;
        const { rows } = await pool.query(query, [username, email, password_hash]);
        return rows[0];
    },

    getUserByEmail: async (email) => {
        const query = `
            SELECT id, username, email, password_hash, user_role
            FROM app_user WHERE email = $1;`;
        const { rows } = await pool.query(query, [email]);
        return rows[0] || null;
    },

    getUserById: async (id) => {
        const query = `
            SELECT id, username, email, user_role
            FROM app_user WHERE id = $1;`;
        const { rows } = await pool.query(query, [id]);
        return rows[0] || null;
    },

    // Публичный профиль (без email)
    getPublicUserById: async (id) => {
        const query = `
            SELECT u.id, u.username, u.user_role,
                (SELECT count(*)::int FROM collection c
                  WHERE c.user_id = u.id AND c.visibility = 'public') AS public_collections_count
            FROM app_user u WHERE u.id = $1;`;
        const { rows } = await pool.query(query, [id]);
        return rows[0] || null;
    },

    // ---------- Настолки ----------
    getGames: async ({ filter, sort, limit, offset }) => {
        const query = `
            SELECT bg.*, ${GAME_GENRES_SQL}
            FROM board_game bg
            WHERE ($1::text IS NULL OR bg.title ILIKE $1)
            ORDER BY bg.title ${direction(sort)}, bg.id
            LIMIT $2 OFFSET $3;`;
        const { rows } = await pool.query(query, [filter ? likePattern(filter) : null, limit, offset]);
        return rows;
    },

    countGames: async ({ filter }) => {
        const query = `
            SELECT count(*)::int AS total FROM board_game bg
            WHERE ($1::text IS NULL OR bg.title ILIKE $1);`;
        const { rows } = await pool.query(query, [filter ? likePattern(filter) : null]);
        return rows[0].total;
    },

    getGameById: async (id) => {
        const query = `
            SELECT bg.*, ${GAME_GENRES_SQL}
            FROM board_game bg WHERE bg.id = $1;`;
        const { rows } = await pool.query(query, [id]);
        return rows[0] || null;
    },

    // ---------- Коллекции ----------
    // В списке показываются только публичные коллекции
    getCollections: async ({ filter, sort, limit, offset }) => {
        const query = `
            SELECT c.id, c.title, c.description, c.visibility, c.user_id,
                   u.username AS owner_username,
                   (SELECT count(*)::int FROM collection_board_game cbg
                     WHERE cbg.collection_id = c.id) AS games_count
            FROM collection c
            JOIN app_user u ON u.id = c.user_id
            WHERE c.visibility = 'public'
              AND ($1::text IS NULL OR c.title ILIKE $1)
            ORDER BY c.title ${direction(sort)}, c.id
            LIMIT $2 OFFSET $3;`;
        const { rows } = await pool.query(query, [filter ? likePattern(filter) : null, limit, offset]);
        return rows;
    },

    countCollections: async ({ filter }) => {
        const query = `
            SELECT count(*)::int AS total FROM collection c
            WHERE c.visibility = 'public'
              AND ($1::text IS NULL OR c.title ILIKE $1);`;
        const { rows } = await pool.query(query, [filter ? likePattern(filter) : null]);
        return rows[0].total;
    },

    getCollectionById: async (id) => {
        const query = `
            SELECT c.id, c.title, c.description, c.visibility, c.user_id,
                   u.username AS owner_username
            FROM collection c
            JOIN app_user u ON u.id = c.user_id
            WHERE c.id = $1;`;
        const { rows } = await pool.query(query, [id]);
        return rows[0] || null;
    },

    getCollectionGames: async (collectionId) => {
        const query = `
            SELECT cbg.board_game_id AS game_id, cbg.rating, cbg.status,
                   bg.title, bg.image_url, bg.min_players, bg.max_players,
                   bg.min_time, bg.max_time, bg.min_age, bg.year_publication, bg.publisher
            FROM collection_board_game cbg
            JOIN board_game bg ON bg.id = cbg.board_game_id
            WHERE cbg.collection_id = $1
            ORDER BY cbg.id;`;
        const { rows } = await pool.query(query, [collectionId]);
        return rows;
    },

    createCollection: async (userId, title, description) => {
        const query = `
            INSERT INTO collection (title, description, user_id)
            VALUES ($1, $2, $3)
            RETURNING id, title, description, visibility, user_id;`;
        const { rows } = await pool.query(query, [title, description, userId]);
        return rows[0];
    },

    // fields: { title?, description? } — обновляются только переданные поля
    updateCollection: async (id, fields) => {
        const sets = [];
        const values = [];
        for (const key of ["title", "description"]) {
            if (key in fields) {
                values.push(fields[key]);
                sets.push(`${key} = $${values.length}`);
            }
        }
        values.push(id);
        const query = `
            UPDATE collection SET ${sets.join(", ")}
            WHERE id = $${values.length}
            RETURNING id, title, description, visibility, user_id;`;
        const { rows } = await pool.query(query, values);
        return rows[0] || null;
    },

    deleteCollection: async (id) => {
        const { rowCount } = await pool.query(`DELETE FROM collection WHERE id = $1;`, [id]);
        return rowCount > 0;
    },

    // ---------- Игры в коллекции ----------
    addGameToCollection: async (collectionId, gameId, rating, status) => {
        const query = `
            INSERT INTO collection_board_game (collection_id, board_game_id, rating, status)
            VALUES ($1, $2, $3, $4)
            RETURNING collection_id, board_game_id AS game_id, rating, status;`;
        const { rows } = await pool.query(query, [collectionId, gameId, rating, status]);
        return rows[0];
    },

    // fields: { rating?, status? }
    updateCollectionGame: async (collectionId, gameId, fields) => {
        const sets = [];
        const values = [];
        for (const key of ["rating", "status"]) {
            if (key in fields) {
                values.push(fields[key]);
                sets.push(`${key} = $${values.length}`);
            }
        }
        values.push(collectionId, gameId);
        const query = `
            UPDATE collection_board_game SET ${sets.join(", ")}
            WHERE collection_id = $${values.length - 1} AND board_game_id = $${values.length}
            RETURNING collection_id, board_game_id AS game_id, rating, status;`;
        const { rows } = await pool.query(query, values);
        return rows[0] || null;
    },

    removeGameFromCollection: async (collectionId, gameId) => {
        const query = `
            DELETE FROM collection_board_game
            WHERE collection_id = $1 AND board_game_id = $2;`;
        const { rowCount } = await pool.query(query, [collectionId, gameId]);
        return rowCount > 0;
    },
};
