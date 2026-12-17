
import {
  integer,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import { defineRelations } from "drizzle-orm";

export const todoShards = sqliteTable("todo_shards", {
  id: text("id").primaryKey(),

  maxUsers: integer("max_users")
    .notNull()
    .default(2),

  status: text("status")
    .notNull()
    .default("active"),

  createdAt: integer("created_at", {
    mode: "timestamp_ms",
  })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const userDirectory = sqliteTable("user_directory", {
  email: text("email").primaryKey(),

  userId: text("user_id").notNull(),

  shardId: text("shard_id")
    .notNull()
    .references(() => todoShards.id),

  createdAt: integer("created_at", {
    mode: "timestamp_ms",
  })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const relations = defineRelations({
  todoShards,
  userDirectory,
});
