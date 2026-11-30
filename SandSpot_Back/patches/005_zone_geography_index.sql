-- Mise à jour d'une base existante : distances calculées sur l'ellipsoïde (adr/0006-calcul-des-distances.md).
-- create.sql contient déjà cet index. À exécuter une seule fois sur la base (port 5433).
-- Les recherches par rayon utilisent ST_DWithin sur location::geography : sans cet index sur
-- la même expression, PostGIS parcourrait toute la table.

CREATE INDEX IF NOT EXISTS idx_zone_location_geography ON zone USING GIST ((location::geography));
