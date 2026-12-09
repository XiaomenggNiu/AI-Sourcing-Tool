import { buildApp } from "./app";
import { loadEnv } from "./config/env";
import { createLLMClient } from "./llm";
import { createPrismaClient, pingDatabase } from "./repositories";

async function main() {
  const env = loadEnv();
  const prisma = createPrismaClient(env.DATABASE_URL);
  const app = await buildApp(
    { llm: createLLMClient(env), dbPing: () => pingDatabase(prisma) },
    { logger: { level: env.NODE_ENV === "production" ? "info" : "debug" } },
  );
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
