CREATE TABLE `riders` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`status` enum('AVAILABLE','BUSY','OFFLINE') NOT NULL DEFAULT 'OFFLINE',
	`capacity` int NOT NULL DEFAULT 2,
	`active_orders` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `riders_id` PRIMARY KEY(`id`),
	CONSTRAINT `riders_user_id_unique` UNIQUE(`user_id`)
);
--> statement-breakpoint
ALTER TABLE `riders` ADD CONSTRAINT `riders_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;