import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(5000),
  CLIENT_ORIGIN: z.string().url().default("http://localhost:5173"),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  ADMIN_JWT_SECRET: z.string().min(16, "ADMIN_JWT_SECRET must be at least 16 characters"),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-3.6-flash"),
  GEMINI_DAILY_REQUEST_LIMIT: z.coerce.number().int().min(1).default(10),
  GEMINI_USER_DAILY_LIMIT: z.coerce.number().int().min(1).default(1),
  GEMINI_REQUESTS_PER_MINUTE_LIMIT: z.coerce.number().int().min(1).default(2),
  GEMINI_MAX_INPUT_CHARS: z.coerce.number().int().min(1000).max(500000).default(40000),
  GEMINI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(1024).max(32768).default(8192),
  MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(25).default(10),
}).superRefine((values, ctx) => {
  if (values.NODE_ENV === "production") {
    if (values.JWT_SECRET === values.ADMIN_JWT_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ADMIN_JWT_SECRET"],
        message: "ADMIN_JWT_SECRET must be different from JWT_SECRET in production",
      });
    }
    for (const key of ["JWT_SECRET", "ADMIN_JWT_SECRET"] as const) {
      if (values[key].length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${key} must be at least 32 characters in production`,
        });
      }
      if (/replace-with|change-me|example|sample/i.test(values[key])) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${key} must be replaced with a unique random secret in production`,
        });
      }
    }
  }
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === "production";
