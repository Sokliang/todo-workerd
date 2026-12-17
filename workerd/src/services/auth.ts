import type {
  AuthenticatedUser,
  AuthenticatedUserResponse,
} from "../types/api";

export async function getAuthenticatedUser(
  request: Request,
  env: CloudflareBindings,
): Promise<AuthenticatedUser | null> {
  const directory = env.USER_DIRECTORY.getByName("main");

  const response = await directory.fetch(
    new Request("http://directory/api/directory/me", {
      method: "GET",
      headers: {
        Cookie: request.headers.get("Cookie") ?? "",
      },
    }),
  );

  if (!response.ok) return null;

  const result = await response.json<AuthenticatedUserResponse>();

  return result.success ? result.data : null;
}
