-- Mise à jour d'une base créée avec l'ancien create.sql, sans tout recréer.
-- Dans l'ancien schéma, review.target_id pointait vers alert : un avis porte sur un TERRAIN.
-- La table était inutilisée jusqu'ici : on supprime les avis éventuels avant de changer la clé.
-- À exécuter une seule fois sur la base (port 5433). create.sql contient déjà ce schéma.

BEGIN;

DELETE FROM review;

ALTER TABLE review DROP CONSTRAINT IF EXISTS fk_review_target;
ALTER TABLE review RENAME COLUMN target_id TO zone_id;
ALTER TABLE review ADD CONSTRAINT fk_review_zone FOREIGN KEY (zone_id) REFERENCES zone(id) ON DELETE CASCADE;
ALTER TABLE review ADD CONSTRAINT uq_review_author_zone UNIQUE (author_id, zone_id);
ALTER TABLE review ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE;
CREATE INDEX idx_review_zone ON review (zone_id);

COMMIT;
