CREATE TABLE `user_directory` (
	`email` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`shard_id` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_user_directory_shard_id_todo_shards_id_fk` FOREIGN KEY (`shard_id`) REFERENCES `todo_shards`(`id`)
);
--> statement-breakpoint
DROP TABLE `sessions`;--> statement-breakpoint
DROP TABLE `users`;