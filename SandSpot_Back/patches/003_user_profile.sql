-- Mise à jour d'une base existante : gestion du compte (page Profil, issue #3).
-- create.sql contient déjà ce schéma. À exécuter une seule fois sur la base (port 5433).
-- - user.created_at : « Membre depuis … » (les comptes existants prennent la date du patch) ;
-- - alert.creator_id nullable + ON DELETE SET NULL : à la suppression d'un compte, ses alertes
--   restent pour les joueurs inscrits, sans plus être rattachées à lui (RGPD).

BEGIN;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE alert ALTER COLUMN creator_id DROP NOT NULL;
ALTER TABLE alert DROP CONSTRAINT IF EXISTS fk_alert_creator;
ALTER TABLE alert ADD CONSTRAINT fk_alert_creator FOREIGN KEY (creator_id) REFERENCES "user"(id) ON DELETE SET NULL;

COMMIT;
