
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
