import { RequestHandler } from "express";
import { env, isProd } from "../config/env";
import { AppError } from "../utils/AppError";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function isAllowedMutationOrigin(
  origin: string | undefined,
  production: boolean,
  clientOrigin: string
) {
  return origin === clientOrigin || (!production && origin === undefined);
}

export const validateMutationOrigin: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  if (isAllowedMutationOrigin(req.get("origin"), isProd, env.CLIENT_ORIGIN)) return next();
  return next(new AppError(403, "Cross-origin request rejected.", "UNTRUSTED_ORIGIN"));
};
