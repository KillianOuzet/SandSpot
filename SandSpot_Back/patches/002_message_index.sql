-- Mise à jour d'une base existante : index du chat des alertes.
-- create.sql contient déjà cet index. À exécuter une seule fois sur la base (port 5433).
CREATE INDEX IF NOT EXISTS idx_message_alert ON message (alert_id, id);
