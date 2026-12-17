import { cors } from "hono/cors";
import { getAllowedOrigins } from "../config/environment";

export const corsMiddleware = cors({
  origin: (origin, context) =>
    getAllowedOrigins(context.env.ALLOWED_ORIGINS).includes(origin)
      ? origin
      : undefined,
  credentials: true,
});
