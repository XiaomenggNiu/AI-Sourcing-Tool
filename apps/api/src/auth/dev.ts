import type { FastifyReply } from "fastify";
import type { DevLoginUser } from "@ast/shared";
import type { Repositories } from "../repositories";
import type { SessionManager } from "./session";

/**
 * Local development only (§4.4): pick a seeded user. Routes are registered
 * only when NODE_ENV=development and DEV_LOGIN=true (AC-0.7).
 */
export class DevLoginProvider {
  readonly id = "dev";

  constructor(
    private readonly repos: Repositories,
    private readonly sessions: SessionManager,
  ) {}

  async listUsers(): Promise<DevLoginUser[]> {
    const page = await this.repos.users.list({ limit: 200, active: true });
    return page.items.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role }));
  }

  async login(reply: FastifyReply, userId: string): Promise<boolean> {
    const user = await this.repos.users.findById(userId);
    if (!user || !user.active) return false;
    await this.repos.users.update(user.id, { lastLoginAt: new Date() });
    this.sessions.start(reply, user.id);
    return true;
  }
}
