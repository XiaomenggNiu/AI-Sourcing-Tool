import type { LoginErrorCode } from "@ast/shared";
import type { Repositories, UserRecord } from "../repositories";

/** Verified claims from the identity provider's ID token. */
export interface ExternalIdentity {
  subject: string;
  email: string;
  emailVerified: boolean;
  /** Google Workspace hosted domain (`hd` claim); undefined for personal accounts. */
  hostedDomain?: string;
  name?: string;
}

export type LoginResult = { ok: true; user: UserRecord } | { ok: false; code: LoginErrorCode };

/**
 * Login policy (§4.4, AC-0.1 → AC-0.5). Never creates users.
 * 1. `email_verified` must be true.
 * 2. The token's `hd` claim must equal ALLOWED_GOOGLE_DOMAIN (the URL parameter alone is not trusted).
 * 3. The user must be pre-provisioned: match on `sub` first, then email.
 * 4. The user must be active.
 */
export async function resolveLogin(
  identity: ExternalIdentity,
  deps: { repos: Repositories; allowedDomain: string; now: Date },
): Promise<LoginResult> {
  if (!identity.emailVerified) return { ok: false, code: "email_not_verified" };
  const domain = deps.allowedDomain.trim().toLowerCase();
  if (!domain || identity.hostedDomain?.toLowerCase() !== domain) {
    return { ok: false, code: "domain_not_allowed" };
  }
  const email = identity.email.trim().toLowerCase();
  if (!email.endsWith(`@${domain}`)) return { ok: false, code: "domain_not_allowed" };

  const { users } = deps.repos;
  let user = await users.findBySsoSubject(identity.subject);
  if (!user) {
    const byEmail = await users.findByEmail(email);
    // An email already bound to a different Google account is not taken over.
    if (byEmail && (byEmail.ssoSubject === null || byEmail.ssoSubject === identity.subject))
      user = byEmail;
  }
  if (!user) return { ok: false, code: "not_provisioned" };
  if (!user.active) return { ok: false, code: "deactivated" };

  const updated = await users.update(user.id, {
    lastLoginAt: deps.now,
    ...(user.ssoSubject ? {} : { ssoSubject: identity.subject }),
  });
  return { ok: true, user: updated };
}

/**
 * First admin (§4.4, AC-0.6): when no admin exists, the BOOTSTRAP_ADMIN_EMAIL
 * user is created (or promoted) as an active admin. Does nothing otherwise.
 */
export async function bootstrapAdmin(
  repos: Repositories,
  email: string | undefined,
): Promise<{ created: boolean; userId?: string }> {
  if (!email) return { created: false };
  if ((await repos.users.countAdmins()) > 0) return { created: false };
  const normalized = email.trim().toLowerCase();
  const existing = await repos.users.findByEmail(normalized);
  const user = existing
    ? await repos.users.update(existing.id, { role: "admin", active: true })
    : await repos.users.create({
        email: normalized,
        name: normalized.split("@")[0] ?? normalized,
        role: "admin",
      });
  await repos.audit.write({
    actorId: null,
    action: "auth.bootstrap_admin",
    entity: "User",
    entityId: user.id,
    meta: { promoted: !!existing },
  });
  return { created: true, userId: user.id };
}
