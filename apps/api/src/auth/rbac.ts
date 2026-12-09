import type { FastifyReply, FastifyRequest, preHandlerAsyncHookHandler } from "fastify";
import { AuthErrorCode, CSRF_HEADER, type Role } from "@ast/shared";
import { AppError } from "../errors";
import { tokensEqual } from "./session";
import type { CurrentUser } from "./types";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Requires a signed-in, active user. State-changing requests must also send
 * the session's CSRF token in the `x-csrf-token` header (§11).
 */
export const authenticate: preHandlerAsyncHookHandler = async function (
  req: FastifyRequest,
  reply: FastifyReply,
) {
  const current = await this.auth.currentUser(req, reply);
  if (!current) throw AppError.unauthorized();
  if (!SAFE_METHODS.has(req.method)) {
    const header = req.headers[CSRF_HEADER];
    if (typeof header !== "string" || !tokensEqual(header, current.session.csrfToken)) {
      throw new AppError(
        403,
        AuthErrorCode.CSRF_INVALID,
        "Your session token is missing or out of date. Reload the page and try again.",
      );
    }
  }
  req.currentUser = current;
};

/** Role check; use after `authenticate`. Roles come from our database, not Google (§4.4). */
export function requireRole(...roles: Role[]): preHandlerAsyncHookHandler {
  return async (req) => {
    const role = req.currentUser?.user.role;
    if (!role || !roles.includes(role)) throw AppError.forbidden();
  };
}

export function userOf(req: FastifyRequest): CurrentUser["user"] {
  if (!req.currentUser) throw AppError.unauthorized();
  return req.currentUser.user;
}

declare module "fastify" {
  interface FastifyRequest {
    currentUser: CurrentUser | null;
  }
}
