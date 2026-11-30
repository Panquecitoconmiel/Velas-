-- Ventas registradas desde el panel (pedidos por WhatsApp): tipo SALE, cliente y precio por pieza.
ALTER TABLE `InventoryMovement`
    MODIFY `type` ENUM('IN', 'OUT', 'ADJUSTMENT', 'RESERVATION', 'RELEASE', 'SALE') NOT NULL,
    ADD COLUMN `customerId` VARCHAR(191) NULL,
    ADD COLUMN `unitPriceCents` INTEGER NULL;

CREATE INDEX `InventoryMovement_customerId_createdAt_idx` ON `InventoryMovement`(`customerId`, `createdAt`);
CREATE INDEX `InventoryMovement_type_createdAt_idx` ON `InventoryMovement`(`type`, `createdAt`);

ALTER TABLE `InventoryMovement` ADD CONSTRAINT `InventoryMovement_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Último inicio de sesión de cada usuario (lo ve la administración en Clientes).
ALTER TABLE `User` ADD COLUMN `lastLoginAt` DATETIME(3) NULL;
