import { buildApp } from "./app";
import { createAuth } from "./auth";
import { loadEnv } from "./config/env";
import { createLLMClient } from "./llm";
import { createPrismaClient, createPrismaRepositories, pingDatabase } from "./repositories";
import { bootstrapAdmin } from "./services/login";

async function main() {
  const env = loadEnv();
  const prisma = createPrismaClient(env.DATABASE_URL);
  const repos = createPrismaRepositories(prisma);

  // §4.4: first admin on first start, only when no admin exists (AC-0.6).
  const bootstrap = await bootstrapAdmin(repos, env.BOOTSTRAP_ADMIN_EMAIL);

  const auth = createAuth(env, repos);
  const app = await buildApp(
    {
      env,
      llm: createLLMClient(env),
      repos,
      auth: auth.provider,
      devLogin: auth.devLogin,
      dbPing: () => pingDatabase(prisma),
    },
    { logger: { level: env.NODE_ENV === "production" ? "info" : "debug" } },
  );
  if (bootstrap.created) app.log.info("bootstrap admin created");
  if (auth.devLogin) app.log.warn("dev login is enabled (development only)");
  app.addHook("onClose", async () => prisma.$disconnect());

  const close = async () => {
    await app.close();
    process.exit(0);
  };
  process.on("SIGINT", close);
  process.on("SIGTERM", close);

  await app.listen({ port: env.PORT, host: "0.0.0.0" });
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
