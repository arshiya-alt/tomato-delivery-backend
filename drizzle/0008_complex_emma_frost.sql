CREATE TABLE `rider_offers` (
	`id` varchar(36) NOT NULL,
	`order_id` varchar(36) NOT NULL,
	`rider_id` varchar(36) NOT NULL,
	`status` enum('PENDING','ACCEPTED','EXPIRED','REJECTED') NOT NULL DEFAULT 'PENDING',
	`expires_at` timestamp NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rider_offers_id` PRIMARY KEY(`id`),
	CONSTRAINT `offers_order_rider_unique` UNIQUE(`order_id`,`rider_id`)
);
--> statement-breakpoint
ALTER TABLE `rider_offers` ADD CONSTRAINT `rider_offers_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rider_offers` ADD CONSTRAINT `rider_offers_rider_id_riders_id_fk` FOREIGN KEY (`rider_id`) REFERENCES `riders`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `offers_order_idx` ON `rider_offers` (`order_id`);--> statement-breakpoint
CREATE INDEX `offers_rider_idx` ON `rider_offers` (`rider_id`);--> statement-breakpoint
CREATE INDEX `offers_status_idx` ON `rider_offers` (`status`);--> statement-breakpoint
CREATE INDEX `offers_expiry_idx` ON `rider_offers` (`expires_at`);