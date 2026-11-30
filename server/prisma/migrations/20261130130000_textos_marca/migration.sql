-- Quita la descripción de ejemplo de la categoría Navidad (solo si no se ha cambiado desde el panel).
UPDATE `Category` SET `description` = NULL WHERE `slug` = 'navidad' AND `description` = 'Velas para regalar y llenar tu casa de Navidad.';
