CREATE TYPE role_type AS ENUM ('user', 'publisher', 'admin');

CREATE TABLE IF NOT EXISTS app_user (
  id serial PRIMARY KEY,
  username varchar(30) UNIQUE NOT NULL CHECK(length(trim(username)) > 0),
  email varchar(255) UNIQUE NOT NULL CHECK(length(trim(email)) > 0),
  password_hash varchar(60) NOT NULL,
  user_role role_type DEFAULT 'user'
);

CREATE TYPE visibility_collection_board_game AS ENUM ('private', 'unlisted', 'public');

CREATE TABLE IF NOT EXISTS collection (
  id serial PRIMARY KEY,
  title varchar(255) NOT NULL CHECK(length(trim(title)) > 0),
  description text CHECK(length(trim(description)) > 0),
  user_id integer NOT NULL,
  visibility visibility_collection_board_game DEFAULT 'public',
  
  CONSTRAINT collection_user_fk
    FOREIGN KEY (user_id) REFERENCES app_user (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS board_game (
  id serial PRIMARY KEY,
  title varchar(255) NOT NULL CHECK(length(trim(title)) > 0),
  description text NOT NULL CHECK(length(trim(description)) > 0),
  image_url text NOT NULL CHECK(length(trim(image_url)) > 0),
  min_players integer CHECK (min_players > 0) NOT NULL,
  max_players integer CHECK (max_players < 100 AND max_players >= min_players) NOT NULL,
  min_time integer CHECK (min_time > 0) NOT NULL,
  max_time integer CHECK (max_time >= min_time) NOT NULL,
  min_age integer CHECK (min_age > 0) NOT NULL,
  year_publication integer CHECK (year_publication > 0) NOT NULL,
  publisher varchar(255) NOT NULL
);

CREATE TYPE status_collection_board_game AS ENUM ('not_purchased', 'not_played', 'played');

CREATE TABLE IF NOT EXISTS collection_board_game (
  id serial PRIMARY KEY,
  collection_id integer NOT NULL,
  board_game_id integer NOT NULL,
  rating integer CHECK (rating BETWEEN 1 AND 5),
  status status_collection_board_game,

  UNIQUE(collection_id, board_game_id),
  
  CONSTRAINT collection_to_board_game_fk
    FOREIGN KEY (collection_id) REFERENCES collection (id)
    ON DELETE CASCADE,
    
  CONSTRAINT board_game_to_collection_fk
    FOREIGN KEY (board_game_id) REFERENCES board_game (id)
    ON UPDATE CASCADE


);

CREATE TABLE IF NOT EXISTS genre (
  id serial PRIMARY KEY,
  title varchar(30) UNIQUE NOT NULL CHECK(length(trim(title)) > 0),

  UNIQUE(title)
);

CREATE TABLE IF NOT EXISTS board_game_genre (
  id serial PRIMARY KEY,
  board_game_id integer NOT NULL,
  genre_id integer NOT NULL,

  UNIQUE(board_game_id, genre_id),
  
  CONSTRAINT board_game_to_genre_fk
    FOREIGN KEY (board_game_id) REFERENCES board_game (id)
    ON UPDATE CASCADE,

  CONSTRAINT genre_to_board_game_fk
    FOREIGN KEY (genre_id) REFERENCES genre (id)
    ON UPDATE CASCADE
);



-- =========================================
-- 1. Заполнение таблицы genre
-- =========================================

INSERT INTO genre (title) VALUES
('Стратегия'),
('Приключения'),
('Экономика'),
('Кооперативная'),
('Карточная'),
('Абстрактная'),
('Семейная');


-- =========================================
-- 2. Заполнение таблицы board_game
-- =========================================

INSERT INTO board_game (
    title,
    description,
    image_url,
    min_players,
    max_players,
    min_time,
    max_time,
    min_age,
    year_publication,
    publisher
) VALUES

(
    'Catan',
    'Стратегическая игра о заселении острова, добыче ресурсов и строительстве поселений и городов.',
    'https://upload.wikimedia.org/wikipedia/en/a/a3/Catan-2015-boxart.jpg',
    3, 4, 60, 120, 10, 1995, 'Kosmos'
),

(
    'Carcassonne',
    'Игра по созданию средневекового ландшафта с городами, дорогами, монастырями и полями.',
    'https://upload.wikimedia.org/wikipedia/en/1/1c/Carcassonne-game.jpg',
    2, 5, 30, 45, 7, 2000, 'Hans im Glück'
),

(
    'Ticket to Ride',
    'Игроки строят железнодорожные маршруты между городами и выполняют транспортные задания.',
    'https://upload.wikimedia.org/wikipedia/en/9/92/Ticket_to_Ride_board_game_box.jpg',
    2, 5, 30, 60, 8, 2004, 'Days of Wonder'
),

(
    'Pandemic',
    'Кооперативная игра, в которой участники совместно борются с распространением опасных заболеваний.',
    'https://upload.wikimedia.org/wikipedia/en/3/3f/Pandemic_board_game.jpg',
    2, 4, 45, 60, 8, 2008, 'Z-Man Games'
),

(
    '7 Wonders',
    'Карточная стратегическая игра о развитии древних цивилизаций и строительстве чудес света.',
    'https://upload.wikimedia.org/wikipedia/en/5/5a/7_Wonders_board_game.jpg',
    2, 7, 30, 30, 10, 2010, 'Repos Production'
),

(
    'Dixit',
    'Творческая карточная игра, в которой участники придумывают ассоциации к иллюстрированным картам.',
    'https://upload.wikimedia.org/wikipedia/en/4/4e/Dixit_board_game.jpg',
    3, 8, 30, 30, 8, 2008, 'Libellud'
),

(
    'Chess',
    'Классическая абстрактная стратегическая игра для двух игроков, основанная на тактическом мышлении.',
    'https://upload.wikimedia.org/wikipedia/commons/6/6f/ChessSet.jpg',
    2, 2, 15, 120, 6, 1475, 'Traditional'
),

(
    'Codenames',
    'Командная игра на ассоциации, в которой капитаны помогают своим командам находить секретных агентов.',
    'https://upload.wikimedia.org/wikipedia/en/8/8e/Codenames_board_game.jpg',
    2, 8, 15, 30, 10, 2015, 'Czech Games Edition'
),

(
    'Splendor',
    'Экономическая игра о торговле драгоценными камнями и развитии торговой империи.',
    'https://upload.wikimedia.org/wikipedia/en/2/2f/Splendor_board_game.jpg',
    2, 4, 30, 30, 10, 2014, 'Space Cowboys'
),

(
    'Azul',
    'Абстрактная семейная игра, в которой участники создают узоры из цветных плиток.',
    'https://upload.wikimedia.org/wikipedia/en/a/a2/Azul_board_game.jpg',
    2, 4, 30, 45, 8, 2017, 'Plan B Games'
);


-- =========================================
-- 3. Связи игр с жанрами
-- =========================================

INSERT INTO board_game_genre (board_game_id, genre_id) VALUES

-- Catan
(1, 1),
(1, 3),
(1, 7),

-- Carcassonne
(2, 1),
(2, 2),
(2, 7),

-- Ticket to Ride
(3, 1),
(3, 7),

-- Pandemic
(4, 2),
(4, 4),

-- 7 Wonders
(5, 1),
(5, 3),
(5, 5),

-- Dixit
(6, 5),
(6, 7),

-- Chess
(7, 1),
(7, 6),

-- Codenames
(8, 4),
(8, 5),
(8, 7),

-- Splendor
(9, 1),
(9, 3),

-- Azul
(10, 6),
(10, 7);
