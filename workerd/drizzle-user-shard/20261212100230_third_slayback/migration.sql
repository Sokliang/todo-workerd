CREATE TABLE `shard_users` (
	`user_id` text PRIMARY KEY,
	`email` text NOT NULL UNIQUE,
	`created_at` integer NOT NULL
);
