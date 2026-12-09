import type { Role, Settings } from "@ast/shared";

/**
 * Repository interfaces (§4.1). Services depend on these, never on Prisma.
 * A future ATS-backed implementation (P2-3) implements the same interfaces.
 */

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: Role;
  ssoSubject: string | null;
  lastLoginAt: Date | null;
  hasLiteSeat: boolean;
  inmailMonthlyQuota: number;
  active: boolean;
  createdAt: Date;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface NewUser {
  email: string;
  name: string;
  role: Role;
  hasLiteSeat?: boolean;
  inmailMonthlyQuota?: number;
  active?: boolean;
}

export type UserPatch = Partial<
  Pick<
    UserRecord,
    "name" | "role" | "active" | "hasLiteSeat" | "inmailMonthlyQuota" | "ssoSubject" | "lastLoginAt"
  >
>;

export interface UserRepository {
  findById(id: string): Promise<UserRecord | null>;
  findByEmail(email: string): Promise<UserRecord | null>;
  findBySsoSubject(sub: string): Promise<UserRecord | null>;
  list(opts: { cursor?: string; limit: number; active?: boolean }): Promise<Page<UserRecord>>;
  create(data: NewUser): Promise<UserRecord>;
  update(id: string, patch: UserPatch): Promise<UserRecord>;
  countActiveAdmins(): Promise<number>;
  countAdmins(): Promise<number>;
}

export interface SettingRepository {
  /** Stored values only; callers merge with defaults. */
  getAll(): Promise<Partial<Record<keyof Settings, unknown>>>;
  setMany(values: Partial<Settings>): Promise<void>;
}

export interface AuditEntry {
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string;
  meta?: Record<string, unknown>;
}

export interface AuditLogRepository {
  write(entry: AuditEntry): Promise<void>;
}

export interface Repositories {
  users: UserRepository;
  settings: SettingRepository;
  audit: AuditLogRepository;
}
