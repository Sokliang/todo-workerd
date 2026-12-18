import type { Hono } from "hono";
import { getAuthenticatedUser } from "../services/auth";

type App = Hono<{ Bindings: CloudflareBindings }>;

export function registerApiRoutes(app: App): void {
  app.get("/", (context) => {
    return context.json({
      name: "Todo Platform API",
      status: "running",
      environment: context.env.APP_ENV,
    });
  });

  app.get("/api/health", (context) => {
    return context.json({
      success: true,
      message: "API is healthy",
      environment: context.env.APP_ENV,
    });
  });

  app.get("/ws", async (context) => {
    const user = await getAuthenticatedUser(context.req.raw, context.env);

    if (!user) {
      return context.json(
        { success: false, message: "Not authenticated" },
        401,
      );
    }

    const database = context.env.USER_DATABASE.getByName(user.id);
    return database.fetch(context.req.raw);
  });

  app.all("/api/todos", async (context) => {
    const user = await getAuthenticatedUser(context.req.raw, context.env);

    if (!user) {
      return context.json(
        { success: false, message: "Not authenticated" },
        401,
      );
    }

    const database = context.env.USER_DATABASE.getByName(user.id);
    return database.fetch(context.req.raw);
  });

  app.all("/api/directory", (context) => {
    const directory = context.env.USER_DIRECTORY.getByName("main");
    return directory.fetch(context.req.raw);
  });

  app.all("/api/directory/*", (context) => {
    const directory = context.env.USER_DIRECTORY.getByName("main");
    return directory.fetch(context.req.raw);
  });

  app.get("/api/test/directory", async (context) => {
    const stub = context.env.USER_DIRECTORY.getByName("main");
    return stub.fetch("http://directory/api/directory/me");
  });

  app.get("/api/test/shard", async (context) => {
    const stub = context.env.USER_SHARD.getByName("test-shard");
    return stub.fetch("http://shard/internal/users");
  });

  app.get("/api/test/database", async (context) => {
    const stub = context.env.USER_DATABASE.getByName("test-user");
    return stub.fetch("http://database/internal/me");
  });

  app.get("/api/test/kv", async (context) => {
    await context.env.APP_KV.put("test", "Hello from KV!");
    const value = await context.env.APP_KV.get("test");
    return context.json({ value });
  });

  app.get("/api/test/r2", async (context) => {
    await context.env.APP_BUCKET.put(
      "hello.txt",
      "Hello from R2!",
    );

    const object = await context.env.APP_BUCKET.get("hello.txt");

    if (!object) {
      return context.json({ error: "Object not found" }, 404);
    }

    return context.json({
      value: await object.text(),
    });
  });

  app.post("/api/test/queue", async (context) => {
    const queue = context.env.TODO_QUEUE;

    if (!queue) {
      return context.json(
        { success: false, message: "Queue binding unavailable" },
        500,
      );
    }

    await queue.send({
      message: "Hello from Todo Queue!",
      createdAt: new Date().toISOString(),
    });

    return context.json({
      success: true,
      message: "Message sent to queue!",
    });
  });
}
