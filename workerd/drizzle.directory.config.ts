
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  driver: "durable-sqlite",
  schema: "./src/db/directory-schema.ts",
  out: "./drizzle-directory",
});
// out: "./drizzle-directory", name dir folder create