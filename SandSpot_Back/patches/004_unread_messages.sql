-- Mise à jour d'une base existante : messages non lus (pastilles et cloche, issue #21).
-- create.sql contient déjà ce schéma. À exécuter une seule fois sur la base (port 5433).
-- Les inscriptions existantes partent du dernier message de leur alerte :
-- personne n'a de « non lus » pour des messages écrits avant ce patch.

BEGIN;

ALTER TABLE "join" ADD COLUMN IF NOT EXISTS last_read_message_id INT;

UPDATE "join" j
SET last_read_message_id = (SELECT MAX(m.id) FROM message m WHERE m.alert_id = j.alert_id)
WHERE last_read_message_id IS NULL;

COMMIT;
