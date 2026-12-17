CREATE TABLE `todo_shards` (
	`id` text PRIMARY KEY,
	`max_users` integer DEFAULT 2 NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `users` ADD `shard_id` text REFERENCES todo_shards(id);