-- Ficha técnica del producto y recomendaciones de uso y cuidado de la tienda.
ALTER TABLE `Product` ADD COLUMN `details` TEXT NULL;
ALTER TABLE `StoreSettings` ADD COLUMN `careGuide` TEXT NULL;
