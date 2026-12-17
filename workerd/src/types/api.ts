import { todos } from "../db/schema";

export type AuthenticatedUser = {
  id: string;
  email: string;
  shardId: string | null;
};

export type AuthenticatedUserResponse = {
  success: boolean;
  data: AuthenticatedUser;
};

export type Todo = typeof todos.$inferSelect;

export type TodoUpdate = Partial<
  Pick<Todo, "title" | "completed">
>;
