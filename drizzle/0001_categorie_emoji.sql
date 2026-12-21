ALTER TABLE `categories` ADD `emoji` text;--> statement-breakpoint
-- Catégories par défaut : on garde les emoji affichés jusqu'ici sur l'accueil.
UPDATE `categories` SET `emoji` = '🍽️' WHERE `name_norm` = 'type de plat';--> statement-breakpoint
UPDATE `categories` SET `emoji` = '🍳' WHERE `name_norm` = 'appareil';--> statement-breakpoint
UPDATE `categories` SET `emoji` = '⏳' WHERE `name_norm` = 'temps';--> statement-breakpoint
UPDATE `categories` SET `emoji` = '🥗' WHERE `name_norm` = 'regime';--> statement-breakpoint
UPDATE `categories` SET `emoji` = '🌸' WHERE `name_norm` = 'saison';
