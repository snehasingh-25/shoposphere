-- Manual migration: frame size PDP toggle (run if prisma db push is not used)
ALTER TABLE `Product` ADD COLUMN `showFrameSizeOptions` BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE `Product` ADD COLUMN `frameBasePrice` DOUBLE NULL;