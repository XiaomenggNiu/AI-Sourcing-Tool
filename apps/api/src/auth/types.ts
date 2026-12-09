import type { FastifyReply, FastifyRequest } from "fastify";
import type { UserRecord } from "../repositories";
import type { SessionData } from "./session";

export interface CurrentUser {
  user: UserRecord;
  session: SessionData;
}

/**
 * Login boundary (§4.4, P2-2). Routes talk only to this interface, so the
 * ATS's login can replace Google later without touching services.
 */
export interface AuthProvider {
  readonly id: string;
  /** Begin login: redirect the browser to the identity provider. */
  startLogin(req: FastifyRequest, reply: FastifyReply): Promise<FastifyReply>;
  /** Finish login: verify the response, apply the login policy, start a session, redirect. */
  handleCallback(req: FastifyRequest, reply: FastifyReply): Promise<FastifyReply>;
  logout(req: FastifyRequest, reply: FastifyReply): Promise<void>;
  /** The signed-in, active user for this request, or null. */
  currentUser(req: FastifyRequest, reply: FastifyReply): Promise<CurrentUser | null>;
}
