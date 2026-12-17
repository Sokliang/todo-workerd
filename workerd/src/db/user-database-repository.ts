import { and, desc, eq, gt } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import * as schema from "./schema";
import {
  hashPassword,
  isPasswordHash,
  verifyPassword,
} from "../utils/password";
import {
  createSessionToken,
  hashSessionToken,
} from "../utils/session";
import { getCookie } from "../utils/cookies";
import type { TodoUpdate } from "../types/api";

type Database = DrizzleSqliteDODatabase<typeof schema.relations>;

export class UserDatabaseRepository {
  constructor(private readonly db: Database) {}

  async register(email: string, password: string): Promise<boolean> {
    const existing = await this.db
      .select()
      .from(schema.profile)
      .get();

    if (existing) return false;

    const passwordHash = await hashPassword(password);

    await this.db.insert(schema.profile).values({
      email,
      passwordHash: JSON.stringify(passwordHash),
    });

    return true;
  }

  async login(
    email: string,
    password: string,
  ): Promise<{ email: string; token: string } | null> {
    const user = await this.db
      .select()
      .from(schema.profile)
      .where(eq(schema.profile.email, email))
      .get();

    if (!user) return null;

    let storedHash: unknown;

    try {
      storedHash = JSON.parse(user.passwordHash);
    } catch {
      return null;
    }

    if (!isPasswordHash(storedHash)) return null;

    const valid = await verifyPassword(password, storedHash);

    if (!valid) return null;

    const session = await createSessionToken();

    await this.db.insert(schema.sessions).values({
      id: session.id,
      tokenHash: session.tokenHash,
      expiresAt: session.expiresAt,
    });

    return {
      email: user.email,
      token: session.token,
    };
  }

  async getSession(cookie: string): Promise<{ email: string } | null> {
    const token = getCookie(cookie, "session");

    if (!token) return null;

    const tokenHash = await hashSessionToken(token);

    const session = await this.db
      .select({ id: schema.sessions.id })
      .from(schema.sessions)
      .where(
        and(
          eq(schema.sessions.tokenHash, tokenHash),
          gt(schema.sessions.expiresAt, new Date()),
        ),
      )
      .get();

    if (!session) return null;

    const user = await this.db
      .select({ email: schema.profile.email })
      .from(schema.profile)
      .get();

    return user ?? null;
  }

  async logout(cookie: string): Promise<void> {
    const token = getCookie(cookie, "session");

    if (!token) return;

    const tokenHash = await hashSessionToken(token);

    await this.db
      .delete(schema.sessions)
      .where(eq(schema.sessions.tokenHash, tokenHash));
  }

  async listTodos() {
    return this.db
      .select()
      .from(schema.todos)
      .orderBy(desc(schema.todos.createdAt));
  }

  async createTodo(title: string) {
    const [todo] = await this.db
      .insert(schema.todos)
      .values({ title })
      .returning();

    return todo;
  }

  async updateTodo(id: number, data: TodoUpdate) {
    const [todo] = await this.db
      .update(schema.todos)
      .set(data)
      .where(eq(schema.todos.id, id))
      .returning();

    return todo ?? null;
  }

  async deleteTodo(id: number) {
    const [todo] = await this.db
      .delete(schema.todos)
      .where(eq(schema.todos.id, id))
      .returning();

    return todo ?? null;
  }
}
