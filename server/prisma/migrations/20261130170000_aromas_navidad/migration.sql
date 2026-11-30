-- Aromas de Navidad proporcionados por Auroma Candles (solo si aún no se escribió una lista en el panel).
UPDATE `StoreSettings` SET `aromas` = 'Frutos Rojos y Vainilla\nCiprés Navideño\nFestina Navideña\nFlor de Nochebuena\nPonche Navideño\nFrozen Berries\nBastón de Caramelo\nPino de Navidad y Vainilla\nHolly\nGalleta de Jengibre' WHERE `id` = 1 AND (`aromas` IS NULL OR `aromas` = '');
