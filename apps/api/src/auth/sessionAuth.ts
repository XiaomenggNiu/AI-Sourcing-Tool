import type { FastifyReply, FastifyRequest } from "fastify";
import type { Repositories } from "../repositories";
import type { SessionManager } from "./session";
import type { CurrentUser } from "./types";

/** Shared session half of every AuthProvider: current user + logout. */
export class SessionAuth {
  constructor(
    protected readonly repos: Repositories,
    protected readonly sessions: SessionManager,
  ) {}

  async currentUser(req: FastifyRequest, reply: FastifyReply): Promise<CurrentUser | null> {
    const session = this.sessions.read(req);
    if (!session) return null;
    const user = await this.repos.users.findById(session.userId);
    if (!user || !user.active) {
      this.sessions.clear(reply);
      return null;
    }
    this.sessions.touch(reply, session);
    return { user, session };
  }

  async logout(_req: FastifyRequest, reply: FastifyReply): Promise<void> {
    this.sessions.clear(reply);
  }
}
