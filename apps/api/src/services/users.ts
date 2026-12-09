import { AuthErrorCode, type CreateUserBody, type UpdateUserBody, type UserDto } from "@ast/shared";
import { AppError } from "../errors";
import { isUniqueViolation, type Repositories, type UserRecord } from "../repositories";

export function toUserDto(u: UserRecord): UserDto {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    active: u.active,
    hasLiteSeat: u.hasLiteSeat,
    inmailMonthlyQuota: u.inmailMonthlyQuota,
    lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
    createdAt: u.createdAt.toISOString(),
  };
}

export class UsersService {
  constructor(
    private readonly repos: Repositories,
    private readonly allowedDomain: string,
  ) {}

  async list(opts: { cursor?: string; limit: number; active?: boolean }) {
    const page = await this.repos.users.list(opts);
    return { items: page.items.map(toUserDto), nextCursor: page.nextCursor };
  }

  async get(id: string) {
    const user = await this.repos.users.findById(id);
    if (!user) throw AppError.notFound("User not found");
    return toUserDto(user);
  }

  /** Admin "Add user by email" (§6.8). Only company-domain emails. */
  async create(actorId: string, body: CreateUserBody) {
    const domain = this.allowedDomain.trim().toLowerCase();
    if (!domain || !body.email.endsWith(`@${domain}`)) {
      throw AppError.badRequest(
        AuthErrorCode.EMAIL_DOMAIN_NOT_ALLOWED,
        `Only @${domain || "company"} email addresses can be added.`,
      );
    }
    let user: UserRecord;
    try {
      user = await this.repos.users.create(body);
    } catch (err) {
      if (isUniqueViolation(err))
        throw new AppError(
          409,
          AuthErrorCode.USER_EXISTS,
          "A user with this email already exists.",
        );
      throw err;
    }
    await this.repos.audit.write({
      actorId,
      action: "user.created",
      entity: "User",
      entityId: user.id,
      meta: { role: user.role },
    });
    return toUserDto(user);
  }

  async update(actorId: string, id: string, patch: UpdateUserBody) {
    const user = await this.repos.users.findById(id);
    if (!user) throw AppError.notFound("User not found");

    if (id === actorId && (patch.active === false || (patch.role && patch.role !== user.role))) {
      throw AppError.badRequest(
        AuthErrorCode.CANNOT_MODIFY_SELF,
        "You can't change your own role or deactivate yourself.",
      );
    }
    const losesAdmin =
      user.role === "admin" &&
      user.active &&
      (patch.active === false || (patch.role && patch.role !== "admin"));
    if (losesAdmin && (await this.repos.users.countActiveAdmins()) <= 1) {
      throw AppError.badRequest(AuthErrorCode.LAST_ADMIN, "At least one active admin is required.");
    }

    const updated = await this.repos.users.update(id, patch);
    const changed = Object.keys(patch).filter(
      (k) => patch[k as keyof UpdateUserBody] !== undefined,
    );
    await this.repos.audit.write({
      actorId,
      action: patch.active === false ? "user.deactivated" : "user.updated",
      entity: "User",
      entityId: id,
      meta: { changed },
    });
    return toUserDto(updated);
  }
}
