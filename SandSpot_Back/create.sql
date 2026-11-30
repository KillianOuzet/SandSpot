-- Suppression des tables existantes (dans l'ordre inverse des dépendances)
DROP TABLE IF EXISTS "join" CASCADE;
DROP TABLE IF EXISTS review CASCADE;
DROP TABLE IF EXISTS message CASCADE;
DROP TABLE IF EXISTS alert CASCADE;
DROP TABLE IF EXISTS level CASCADE;
DROP TABLE IF EXISTS zone CASCADE;
DROP TABLE IF EXISTS "user" CASCADE;
DROP TABLE IF EXISTS role CASCADE;

CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. Table ROLE
CREATE TABLE role (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

-- 2. Table USER
CREATE TABLE "user" (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role_id INT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP, -- « Membre depuis » du profil
    CONSTRAINT fk_user_role FOREIGN KEY (role_id) REFERENCES role(id) ON DELETE RESTRICT
);

-- 3. Table ZONE (Coordonnées séparées + Code Postal)
CREATE TABLE zone (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    location GEOMETRY(Point, 4326) NOT NULL, -- Point GPS (SRID 4326 = WGS84 standard)
    address VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    postal_code VARCHAR(10) NOT NULL
);

CREATE INDEX idx_zone_location ON zone USING GIST (location);
-- Recherche par rayon et distances en mètres (ST_DWithin / ST_Distance sur geography) :
-- PostGIS ne peut utiliser un index que s'il porte sur la même expression (location::geography)
CREATE INDEX idx_zone_location_geography ON zone USING GIST ((location::geography));

-- 4. Table LEVEL (Ex: Débutant, Intermédiaire, Avancé)
CREATE TABLE level (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

-- 5. Table ALERT (Nombre max de joueurs + Relation vers Level)
CREATE TABLE alert (
    id SERIAL PRIMARY KEY,
    description TEXT,
    date_time TIMESTAMP WITH TIME ZONE NOT NULL,
    max_players INT NOT NULL CHECK (max_players > 0),
    ball BOOLEAN DEFAULT FALSE,
    net BOOLEAN DEFAULT FALSE,
    zone_id INT NOT NULL,
    level_id INT NOT NULL,
    -- NULL quand l'organisateur a supprimé son compte : l'alerte reste pour les joueurs déjà
    -- inscrits, mais plus rien ne la relie à une personne (RGPD : effacement + anonymisation)
    creator_id INT,
    CONSTRAINT fk_alert_zone FOREIGN KEY (zone_id) REFERENCES zone(id) ON DELETE CASCADE,
    CONSTRAINT fk_alert_level FOREIGN KEY (level_id) REFERENCES level(id) ON DELETE RESTRICT,
    CONSTRAINT fk_alert_creator FOREIGN KEY (creator_id) REFERENCES "user"(id) ON DELETE SET NULL
);

-- 6. Table JOIN (Anciennement LIKE - Un utilisateur rejoint une alerte)
CREATE TABLE "join" (
    user_id INT NOT NULL,
    alert_id INT NOT NULL,
    -- Dernier message du chat lu par ce joueur (NULL = aucun) : sert aux pastilles « non lu ».
    -- Pas de clé étrangère : c'est un repère (« tout ce qui est après cet id est nouveau »),
    -- il reste valable même si le message pointé est supprimé avec le compte de son auteur.
    last_read_message_id INT,
    PRIMARY KEY (user_id, alert_id),
    CONSTRAINT fk_join_user FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE,
    CONSTRAINT fk_join_alert FOREIGN KEY (alert_id) REFERENCES alert(id) ON DELETE CASCADE
);

-- 7. Table MESSAGE
CREATE TABLE message (
    id SERIAL PRIMARY KEY,
    content TEXT NOT NULL,
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    sender_id INT NOT NULL,
    alert_id INT NOT NULL,
    CONSTRAINT fk_message_sender FOREIGN KEY (sender_id) REFERENCES "user"(id) ON DELETE CASCADE,
    CONSTRAINT fk_message_alert FOREIGN KEY (alert_id) REFERENCES alert(id) ON DELETE CASCADE
);

-- Lecture des derniers messages du chat d'une alerte
CREATE INDEX idx_message_alert ON message (alert_id, id);

-- 8. Table REVIEW (avis d'un utilisateur sur un terrain, jamais sur une alerte)
CREATE TABLE review (
    id SERIAL PRIMARY KEY,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE, -- NULL tant que l'avis n'a pas été modifié
    author_id INT NOT NULL,
    zone_id INT NOT NULL,
    CONSTRAINT fk_review_author FOREIGN KEY (author_id) REFERENCES "user"(id) ON DELETE CASCADE,
    CONSTRAINT fk_review_zone FOREIGN KEY (zone_id) REFERENCES zone(id) ON DELETE CASCADE,
    -- Un seul avis par utilisateur et par terrain : il le modifie au lieu d'en ajouter un autre,
    -- ce qui empêche de gonfler (ou de faire chuter) la note moyenne
    CONSTRAINT uq_review_author_zone UNIQUE (author_id, zone_id)
);

-- Lecture des avis d'un terrain et calcul de sa note moyenne
CREATE INDEX idx_review_zone ON review (zone_id);

-- Données initiales pour la table LEVEL
INSERT INTO level (name) VALUES
     ('Débutant'),
     ('Intermédiaire'),
     ('Avancé'),
     ('Tous niveaux');

-- Données initiales pour la table ROLE
INSERT INTO role (name) VALUES
    ('Admin'),
    ('Joueur');