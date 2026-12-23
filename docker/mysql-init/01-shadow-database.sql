-- Scratch database for `prisma migrate dev` (SHADOW_DATABASE_URL in server/.env).
-- The app's user can only use its own databases, so it cannot create this itself.
--
-- MySQL runs this file only when the container first creates its data volume.
-- For a volume that already exists, run it once by hand:
--   docker compose exec -T mysql mysql -uroot -proot < docker/mysql-init/01-shadow-database.sql
CREATE DATABASE IF NOT EXISTS smartspend_shadow;
GRANT ALL PRIVILEGES ON smartspend_shadow.* TO 'smartspend'@'%';
