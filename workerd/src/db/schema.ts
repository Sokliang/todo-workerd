
import {
  integer,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import { defineRelations } from "drizzle-orm";

export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey().default(1),

  email: text("email").notNull().unique(),

  passwordHash: text("password_hash").notNull(),

  createdAt: integer("created_at", {
    mode: "timestamp_ms",
  })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),

  tokenHash: text("token_hash").notNull().unique(),

  expiresAt: integer("expires_at", {
    mode: "timestamp_ms",
  }).notNull(),

  createdAt: integer("created_at", {
    mode: "timestamp_ms",
  })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const todos = sqliteTable("todos", {
  id: integer("id").primaryKey({ autoIncrement: true }),

  title: text("title").notNull(),

  completed: integer("completed", { mode: "boolean" })
    .notNull()
    .default(false),

  createdAt: integer("created_at", {
    mode: "timestamp_ms",
  })
    .notNull()
    .$defaultFn(() => new Date()),

  priority: text("priority").notNull().default("normal"),
  test: text("test").notNull().default("test"),
});

export const relations = defineRelations({
  profile,
  sessions,
  todos,
});
