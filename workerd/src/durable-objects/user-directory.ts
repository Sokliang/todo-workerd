
import { DurableObject } from "cloudflare:workers";
import {
  drizzle,
  type DrizzleSqliteDODatabase,
} from "drizzle-orm/durable-sqlite";
import { migrate } from "drizzle-orm/durable-sqlite/migrator";
import migrations from "../../drizzle-directory/migrations.js";
import { eq } from "drizzle-orm";
import * as directorySchema from "../db/directory-schema";
import { MAX_USERS_PER_SHARD } from "../config/sharding";
import { getCookie } from "../utils/cookies";
import {
  isNonEmptyString,
  isRecord,
} from "../utils/validation";

export class UserDirectory extends DurableObject<CloudflareBindings> {
  private readonly db: DrizzleSqliteDODatabase<
    typeof directorySchema.relations
  >;

  constructor(ctx: DurableObjectState, env: CloudflareBindings) {
    super(ctx, env);

    this.db = drizzle(ctx.storage, {
      relations: directorySchema.relations,
    });

    ctx.blockConcurrencyWhile(async () => {
      await migrate(this.db, migrations);
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/directory/register" && request.method === "POST") {
      return this.register(request);
    }

    if (url.pathname === "/api/directory/login" && request.method === "POST") {
      return this.login(request);
    }

    if (url.pathname === "/api/directory/me" && request.method === "GET") {
      return this.getSession(request);
    }

    if (url.pathname === "/api/directory/logout" && request.method === "POST") {
      return this.logout(request);
    }

    return Response.json(
      { success: false, message: "Not found" },
      { status: 404 },
    );
  }

  private async register(request: Request): Promise<Response> {
    const body: unknown = await request.json();

    if (
      !isRecord(body) ||
      !isNonEmptyString(body.email) ||
      !isNonEmptyString(body.password) ||
      body.password.length < 8
    ) {
      return Response.json(
        { success: false, message: "Invalid email or password" },
        { status: 400 },
      );
    }

    const email = body.email.trim().toLowerCase();
    const password = body.password;

    const existing = await this.db
      .select()
      .from(directorySchema.userDirectory)
      .where(eq(directorySchema.userDirectory.email, email))
      .get();

    if (existing) {
      return Response.json(
        { success: false, message: "Email already registered" },
        { status: 409 },
      );
    }

    const userId = crypto.randomUUID();

    // Try existing shards first.
    const shards = await this.db
      .select()
      .from(directorySchema.todoShards)
      .where(eq(directorySchema.todoShards.status, "active"))
      .all();

    for (const shard of shards) {
      const result = await this.registerInShard(
        shard.id,
        shard.maxUsers,
        userId,
        email,
        password,
      );

      if (result) return result;
    }

    // No available shard: create a new one.
    const shardId = crypto.randomUUID();

    await this.db.insert(directorySchema.todoShards).values({
      id: shardId,
      maxUsers: MAX_USERS_PER_SHARD,
      status: "active",
    });

    const result = await this.registerInShard(
      shardId,
      MAX_USERS_PER_SHARD,
      userId,
      email,
      password,
    );

    if (result) return result;

    return Response.json(
      { success: false, message: "Unable to allocate user database" },
      { status: 500 },
    );
  }

  private async registerInShard(
    shardId: string,
    maxUsers: number,
    userId: string,
    email: string,
    password: string,
  ): Promise<Response | null> {
    const room = this.env.USER_SHARD.getByName(shardId);

    const usersResponse = await room.fetch(
      new Request("http://user-shard.internal/internal/users"),
    );

    if (!usersResponse.ok) return null;

    const usersResult = await usersResponse.json<{
      data: { userId: string }[];
    }>();

    if (usersResult.data.length >= maxUsers) return null;

    // Reserve the email centrally before creating the account.
    try {
      await this.db.insert(directorySchema.userDirectory).values({
        email,
        userId,
        shardId,
      });
    } catch {
      return Response.json(
        { success: false, message: "Email already registered" },
        { status: 409 },
      );
    }

    const response = await room.fetch(
      new Request("http://user-shard.internal/internal/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, email, password }),
      }),
    );

    if (!response.ok) {
      await this.db
        .delete(directorySchema.userDirectory)
        .where(eq(directorySchema.userDirectory.email, email));

      if (response.status === 409) return null;

      return response;
    }

    return Response.json({
      success: true,
      message: "Account created successfully",
      data: { id: userId, email },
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

    const email = body.email.trim().toLowerCase();

    const mapping = await this.db
      .select()
      .from(directorySchema.userDirectory)
      .where(eq(directorySchema.userDirectory.email, email))
      .get();

    if (!mapping) {
      return Response.json(
        { success: false, message: "Invalid email or password" },
        { status: 401 },
      );
    }

    const database = this.env.USER_DATABASE.getByName(mapping.userId);

    const response = await database.fetch(
      new Request("http://user-database.internal/internal/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password: body.password,
        }),
      }),
    );

    const result = await response.json<{
      success: boolean;
      message?: string;
      data?: {
        user: { email: string };
        token: string;
      };
    }>();

    if (!response.ok || !result.data) {
      return Response.json(
        { success: false, message: result.message ?? "Login failed" },
        { status: response.status },
      );
    }

    const headers = new Headers();

    headers.append(
      "Set-Cookie",
      `session=${result.data.token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800`,
    );
    headers.append(
      "Set-Cookie",
      `user=${mapping.userId}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800`,
    );

    return Response.json(
      {
        success: true,
        message: "Login successful",
        data: { id: mapping.userId, email },
      },
      { headers },
    );
  }

  private async getSession(request: Request): Promise<Response> {
    const cookie = request.headers.get("Cookie") ?? "";
    const userId = getCookie(cookie, "user");

    if (!userId) {
      return Response.json(
        { success: false, message: "Not authenticated" },
        { status: 401 },
      );
    }

    const mapping = await this.db
      .select()
      .from(directorySchema.userDirectory)
      .where(eq(directorySchema.userDirectory.userId, userId))
      .get();

    if (!mapping) {
      return Response.json(
        { success: false, message: "Not authenticated" },
        { status: 401 },
      );
    }

    const database = this.env.USER_DATABASE.getByName(userId);

    const response = await database.fetch(
      new Request("http://user-database.internal/internal/me", {
        method: "GET",
        headers: { Cookie: cookie },
      }),
    );

    if (!response.ok) {
      return Response.json(
        { success: false, message: "Not authenticated" },
        { status: 401 },
      );
    }

    const result = await response.json<{
      success: boolean;
      data: { email: string };
    }>();

    return Response.json({
      success: true,
      data: {
        id: userId,
        email: result.data.email,
        shardId: mapping.shardId,
      },
    });
  }

  private async logout(request: Request): Promise<Response> {
    const cookie = request.headers.get("Cookie") ?? "";
    const userId = getCookie(cookie, "user");

    if (userId) {
      const database = this.env.USER_DATABASE.getByName(userId);

      await database.fetch(
        new Request("http://user-database.internal/internal/logout", {
          method: "POST",
          headers: { Cookie: cookie },
        }),
      );
    }

    const headers = new Headers();

    headers.append(
      "Set-Cookie",
      "session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0",
    );
    headers.append(
      "Set-Cookie",
      "user=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0",
    );

    return Response.json(
      { success: true, message: "Logged out successfully" },
      { headers },
    );
  }
}
