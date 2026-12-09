import { randomBytes, timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";

export const SESSION_COOKIE = "ast_session";
export const IDLE_TIMEOUT_MS = 12 * 60 * 60 * 1000; // §4.4: 12-hour idle timeout
const REFRESH_AFTER_MS = 60 * 1000; // re-issue the rolling cookie at most once a minute

export interface SessionData {
  userId: string;
  csrfToken: string;
  issuedAt: number;
  lastActivityAt: number;
}

interface Payload {
  u: string;
  c: string;
  i: number;
  a: number;
}

/**
 * Stateless session in a signed, HTTP-only, SameSite=Lax cookie (§4.4, §11).
 * The cookie only identifies the user; every request re-checks the `User` row,
 * so deactivating a user ends their sessions on the next request (AC-0.5).
 */
export class SessionManager {
  constructor(private readonly opts: { secure: boolean; now: () => Date }) {}

  read(req: FastifyRequest): SessionData | null {
    const raw = req.cookies[SESSION_COOKIE];
    if (!raw) return null;
    const unsigned = req.unsignCookie(raw);
    if (!unsigned.valid || !unsigned.value) return null;
    let p: Payload;
    try {
      p = JSON.parse(Buffer.from(unsigned.value, "base64url").toString("utf8")) as Payload;
    } catch {
      return null;
    }
    if (
      typeof p.u !== "string" ||
      typeof p.c !== "string" ||
      typeof p.a !== "number" ||
      typeof p.i !== "number"
    ) {
      return null;
    }
    if (this.opts.now().getTime() - p.a > IDLE_TIMEOUT_MS) return null;
    return { userId: p.u, csrfToken: p.c, issuedAt: p.i, lastActivityAt: p.a };
  }

  /** Start a new session (new CSRF token) for a user. */
  start(reply: FastifyReply, userId: string): SessionData {
    const now = this.opts.now().getTime();
    const data: SessionData = {
      userId,
      csrfToken: randomBytes(24).toString("base64url"),
      issuedAt: now,
      lastActivityAt: now,
    };
    this.write(reply, data);
    return data;
  }

  /** Slide the idle window forward. */
  touch(reply: FastifyReply, data: SessionData): void {
    const now = this.opts.now().getTime();
    if (now - data.lastActivityAt < REFRESH_AFTER_MS) return;
    this.write(reply, { ...data, lastActivityAt: now });
  }

  clear(reply: FastifyReply): void {
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
  }

  private write(reply: FastifyReply, d: SessionData) {
    const payload: Payload = { u: d.userId, c: d.csrfToken, i: d.issuedAt, a: d.lastActivityAt };
    reply.setCookie(SESSION_COOKIE, Buffer.from(JSON.stringify(payload)).toString("base64url"), {
      signed: true,
      httpOnly: true,
      secure: this.opts.secure,
      sameSite: "lax",
      path: "/",
      maxAge: IDLE_TIMEOUT_MS / 1000,
    });
  }
}

export function tokensEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
