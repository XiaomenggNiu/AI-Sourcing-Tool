import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

const HealthResponse = z.object({
  status: z.enum(["ok", "degraded"]),
  db: z.enum(["up", "down"]),
  llm: z.string(),
});

export const healthRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/health",
    { schema: { tags: ["system"], response: { 200: HealthResponse } } },
    async () => {
      const dbUp = await app.deps.dbPing().catch(() => false);
      return {
        status: dbUp ? ("ok" as const) : ("degraded" as const),
        db: dbUp ? ("up" as const) : ("down" as const),
        llm: app.deps.llm.name,
      };
    },
  );
};
