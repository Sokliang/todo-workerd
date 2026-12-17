import { Hono } from "hono";
import { corsMiddleware } from "./middleware/cors";
import { registerApiRoutes } from "./routes/api";

export function createApp() {
  const app = new Hono<{ Bindings: CloudflareBindings }>();

  app.use("*", corsMiddleware);
  registerApiRoutes(app);

  return app;
}

export const app = createApp();
