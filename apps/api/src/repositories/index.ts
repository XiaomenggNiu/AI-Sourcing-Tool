/**
 * Repository interfaces (§4.1, P2-3). Services depend on these; the Prisma
 * implementations live in `./prisma/`. An ATS-backed implementation can be
 * added later without touching services. Interfaces are added per phase.
 */
export { createPrismaClient, pingDatabase } from "./prisma/client";
