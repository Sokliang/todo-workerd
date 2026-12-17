
import {
  integer,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import { defineRelations } from "drizzle-orm";

export const shardUsers = sqliteTable("shard_users", {
  userId: text("user_id").primaryKey(),

  email: text("email").notNull().unique(),

  createdAt: integer("created_at", {
    mode: "timestamp_ms",
  })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const relations = defineRelations({
  shardUsers,
});
