
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  driver: "durable-sqlite",
  schema: "./src/db/user-shard-schema.ts",
  out: "./drizzle-user-shard",
});
