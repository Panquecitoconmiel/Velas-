-- Lista de aromas disponibles (la escribe la administración en Configuración).
ALTER TABLE `StoreSettings` ADD COLUMN `aromas` TEXT NULL;
-- Un aroma por pieza: el campo guarda «Pieza 1: …, Pieza 2: …», así que necesita más espacio.
UPDATE `ProductOption` SET `maxLength` = 600 WHERE `name` = 'Aroma' AND `type` = 'TEXT';
