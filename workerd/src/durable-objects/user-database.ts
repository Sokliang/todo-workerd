import { DurableObject } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { migrate } from "drizzle-orm/durable-sqlite/migrator";
import migrations from "../../drizzle/migrations.js";
import * as schema from "../db/schema";
import { UserDatabaseRepository } from "../db/user-database-repository";
import type { Todo, TodoUpdate } from "../types/api";
import {
  isNonEmptyString,
  isPositiveInteger,
  isRecord,
} from "../utils/validation";

export class UserDatabase extends DurableObject<CloudflareBindings> {
  private readonly repository: UserDatabaseRepository;

  constructor(ctx: DurableObjectState, env: CloudflareBindings) {
    super(ctx, env);

    const db = drizzle(ctx.storage, {
      relations: schema.relations,
    });
    this.repository = new UserDatabaseRepository(db);

    ctx.blockConcurrencyWhile(async () => {
      await migrate(db, migrations);
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/internal/register" && request.method === "POST") {
      return this.register(request);
    }

    if (url.pathname === "/internal/login" && request.method === "POST") {
      return this.login(request);
    }

    if (url.pathname === "/internal/me" && request.method === "GET") {
      return this.getSession(request);
    }

    if (url.pathname === "/internal/logout" && request.method === "POST") {
      return this.logout(request);
    }

    if (url.pathname === "/ws") {
      const auth = await this.getSession(request);
      if (!auth.ok) return auth;

      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
        return new Response("WebSocket upgrade required", { status: 426 });
      }

      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];

      this.ctx.acceptWebSocket(server);

      return new Response(null, {
        status: 101,
        webSocket: client,
      });
    }

    if (url.pathname === "/api/todos") {
      const auth = await this.getSession(request);
      if (!auth.ok) return auth;

      try {
        if (request.method === "GET") {
          return Response.json({
            success: true,
            data: await this.repository.listTodos(),
          });
        }

        if (request.method === "POST") {
          const body: unknown = await request.json();

          if (
            !isRecord(body) ||
            !isNonEmptyString(body.title)
          ) {
            return Response.json(
              { success: false, message: "Title is required" },
              { status: 400 },
            );
          }

          const todo = await this.createTodo(body.title.trim());

          return Response.json(
            { success: true, data: todo },
            { status: 201 },
          );
        }

        if (request.method === "PATCH") {
          return this.patchTodo(request);
        }

        if (request.method === "DELETE") {
          return this.deleteTodoRequest(request);
        }

        return new Response("Method not allowed", {
          status: 405,
          headers: { Allow: "GET, POST, PATCH, DELETE" },
        });
      } catch (error) {
        console.error("Todo API error:", error);

        return Response.json(
          { success: false, message: "Internal server error" },
          { status: 500 },
        );
      }
    }

    return Response.json(
      { success: false, message: "Not found" },
      { status: 404 },
    );
  }

  private async patchTodo(request: Request): Promise<Response> {
    const body: unknown = await request.json();

    if (
      !isRecord(body) ||
      !isPositiveInteger(body.id)
    ) {
      return Response.json(
        { success: false, message: "Valid ID is required" },
        { status: 400 },
      );
    }

    const updates: TodoUpdate = {};

    if (body.title !== undefined) {
      if (!isNonEmptyString(body.title)) {
        return Response.json(
          { success: false, message: "Invalid title" },
          { status: 400 },
        );
      }

      updates.title = body.title.trim();
    }

    if (body.completed !== undefined) {
      if (typeof body.completed !== "boolean") {
        return Response.json(
          { success: false, message: "Invalid completed value" },
          { status: 400 },
        );
      }

      updates.completed = body.completed;
    }

    if (Object.keys(updates).length === 0) {
      return Response.json(
        { success: false, message: "No fields to update" },
        { status: 400 },
      );
    }

    const todo = await this.updateTodo(body.id, updates);

    if (!todo) {
      return Response.json(
        { success: false, message: "Todo not found" },
        { status: 404 },
      );
    }

    return Response.json({ success: true, data: todo });
  }

  private async deleteTodoRequest(request: Request): Promise<Response> {
    const body: unknown = await request.json();

    if (
      !isRecord(body) ||
      !isPositiveInteger(body.id)
    ) {
      return Response.json(
        { success: false, message: "Valid ID is required" },
        { status: 400 },
      );
    }

    const todo = await this.deleteTodo(body.id);

    if (!todo) {
      return Response.json(
        { success: false, message: "Todo not found" },
        { status: 404 },
      );
    }

    return Response.json({ success: true, data: todo });
  }

  private broadcast(type: string, data: unknown): void {
    const message = JSON.stringify({
      type,
      data,
      timestamp: new Date().toISOString(),
    });

    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(message);
      } catch (error) {
        console.error("WebSocket broadcast failed:", error);
      }
    }
  }

  async webSocketMessage(
    ws: WebSocket,
    message: string | ArrayBuffer,
  ): Promise<void> {
    const text =
      typeof message === "string"
        ? message
        : new TextDecoder().decode(message);

    ws.send(JSON.stringify({
      type: "message",
      message: text,
    }));
  }

  private async createTodo(title: string): Promise<Todo> {
    const todo = await this.repository.createTodo(title);

    if (!todo) {
      throw new Error("Todo insert returned no row");
    }

    this.broadcast("todo_created", todo);
    return todo;
  }

  private async updateTodo(
    id: number,
    data: TodoUpdate,
  ): Promise<Todo | null> {
    const todo = await this.repository.updateTodo(id, data);

    if (todo) {
      this.broadcast("todo_updated", todo);
    }

    return todo;
  }

  private async deleteTodo(id: number): Promise<Todo | null> {
    const todo = await this.repository.deleteTodo(id);

    if (todo) {
      this.broadcast("todo_deleted", todo);
    }

    return todo;
  }

  private async register(request: Request): Promise<Response> {
    const body: unknown = await request.json();

    if (
      !isRecord(body) ||
      !isNonEmptyString(body.email) ||
      !isNonEmptyString(body.password)
    ) {
      return Response.json(
        { success: false, message: "Missing registration details" },
        { status: 400 },
      );
    }

    const created = await this.repository.register(
      body.email,
      body.password,
    );

    if (!created) {
      return Response.json(
        { success: false, message: "Database already registered" },
        { status: 409 },
      );
    }

    return Response.json({
      success: true,
      message: "Account created",
    });
  }

  private async login(request: Request): Promise<Response> {
    const body: unknown = await request.json();

    if (
      !isRecord(body) ||
      !isNonEmptyString(body.email) ||
      !isNonEmptyString(body.password)
    ) {
      return Response.json(
        { success: false, message: "Invalid email or password" },
        { status: 400 },
      );
    }

    const login = await this.repository.login(
      body.email,
      body.password,
    );

    if (!login) {
      return Response.json(
        { success: false, message: "Invalid email or password" },
        { status: 401 },
      );
    }

    return Response.json({
      success: true,
      data: {
        user: { email: login.email },
        token: login.token,
      },
    });
  }

  private async getSession(request: Request): Promise<Response> {
    const user = await this.repository.getSession(
      request.headers.get("Cookie") ?? "",
    );

    if (!user) {
      return Response.json(
        { success: false, message: "Not authenticated" },
        { status: 401 },
      );
    }

    return Response.json({
      success: true,
      data: user,
    });
  }

  private async logout(request: Request): Promise<Response> {
    await this.repository.logout(
      request.headers.get("Cookie") ?? "",
    );

    return Response.json(
      { success: true, message: "Logged out successfully" },
      {
        headers: {
          "Set-Cookie": "session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0",
        },
      },
    );
  }
}
