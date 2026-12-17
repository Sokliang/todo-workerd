
import { DurableObject } from "cloudflare:workers";
import {
  drizzle,
  type DrizzleSqliteDODatabase,
} from "drizzle-orm/durable-sqlite";
import type { DurableSQLiteRunResult } from "drizzle-orm/durable-sqlite/session";
import { migrate } from "drizzle-orm/durable-sqlite/migrator";
import type { SQLiteAsyncTransaction } from "drizzle-orm/sqlite-core/async";
import migrations from "../../drizzle-user-shard/migrations.js";
import { eq } from "drizzle-orm";
import * as shardSchema from "../db/user-shard-schema";
import { MAX_USERS_PER_SHARD } from "../config/sharding";
import {
  isNonEmptyString,
  isRecord,
} from "../utils/validation";

export class UserShard extends DurableObject<CloudflareBindings> {
  private readonly db: DrizzleSqliteDODatabase<
    typeof shardSchema.relations
  >;

  constructor(ctx: DurableObjectState, env: CloudflareBindings) {
    super(ctx, env);

    this.db = drizzle(ctx.storage, {
      relations: shardSchema.relations,
    });

    ctx.blockConcurrencyWhile(async () => {
      await migrate(this.db, migrations);
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (
      url.pathname === "/internal/register" &&
      request.method === "POST"
    ) {
      return this.register(request);
    }

    if (
      url.pathname === "/internal/users" &&
      request.method === "GET"
    ) {
      const users = await this.db
        .select()
        .from(shardSchema.shardUsers)
        .all();

      return Response.json({
        success: true,
        data: users,
      });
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
      !isNonEmptyString(body.userId) ||
      !isNonEmptyString(body.email) ||
      !isNonEmptyString(body.password)
    ) {
      return Response.json(
        { success: false, message: "Missing registration details" },
        { status: 400 },
      );
    }

    const userId = body.userId;
    const email = body.email;
    const password = body.password;

    const reserved = this.db.transaction((
      tx: SQLiteAsyncTransaction<
        "sync",
        DurableSQLiteRunResult,
        typeof shardSchema.relations
      >,
    ) => {
      const users = tx
        .select()
        .from(shardSchema.shardUsers)
        .all();

      if (users.some((user) => user.userId === userId)) {
        return "EXISTS";
      }

      if (users.length >= MAX_USERS_PER_SHARD) {
        return "FULL";
      }

      tx.insert(shardSchema.shardUsers).values([
        {
          userId,
          email,
        },
      ]).run();

      return "RESERVED";
    });

    if (reserved === "FULL") {
      return Response.json(
        { success: false, message: "Shard is full" },
        { status: 409 },
      );
    }

    if (reserved === "EXISTS") {
      return Response.json(
        { success: false, message: "User already exists in this shard" },
        { status: 409 },
      );
    }

    try {
      const database = this.env.USER_DATABASE.getByName(userId);

      const response = await database.fetch(
        new Request("http://user-database.internal/internal/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            password,
          }),
        }),
      );

      if (!response.ok) {
        await this.db
          .delete(shardSchema.shardUsers)
          .where(eq(shardSchema.shardUsers.userId, userId));

        return response;
      }

      return Response.json({
        success: true,
        message: "User database created",
        data: {
          userId,
          email,
        },
      });
    } catch (error) {
      await this.db
        .delete(shardSchema.shardUsers)
        .where(eq(shardSchema.shardUsers.userId, userId));

      throw error;
    }
  }
}
