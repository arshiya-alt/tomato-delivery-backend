CREATE TABLE `menu_items` (
	`id` varchar(36) NOT NULL,
	`restaurant_id` varchar(36) NOT NULL,
	`name` varchar(150) NOT NULL,
	`description` varchar(500),
	`price` decimal(10,2) NOT NULL,
	`is_available` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `menu_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `menu_items` ADD CONSTRAINT `menu_items_restaurant_id_restaurants_id_fk` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `menu_restaurant_idx` ON `menu_items` (`restaurant_id`);