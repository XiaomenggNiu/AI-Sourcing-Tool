import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { SettingsSchema, UpdateSettingsBody } from "@ast/shared";
import { authenticate, requireRole, userOf } from "../auth";
import { SettingsService } from "../services/settings";

/** Admin › Settings (§6.8, §10). Admin only. */
export const settingsRoutes: FastifyPluginAsyncZod = async (app) => {
  const settings = new SettingsService(app.deps.repos);
  const guard = { preHandler: [authenticate, requireRole("admin")] };

  app.get(
    "/settings",
    { ...guard, schema: { tags: ["settings"], response: { 200: SettingsSchema } } },
    () => settings.get(),
  );

  app.patch(
    "/settings",
    {
      ...guard,
      schema: { tags: ["settings"], body: UpdateSettingsBody, response: { 200: SettingsSchema } },
    },
    (req) => settings.update(userOf(req).id, req.body),
  );
};
