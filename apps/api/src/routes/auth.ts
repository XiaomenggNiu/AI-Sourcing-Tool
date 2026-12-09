import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { DevLoginUser, MeResponse } from "@ast/shared";
import { AppError } from "../errors";
import { authenticate } from "../auth";
import { toUserDto } from "../services/users";

/** §6.0 Login endpoints. */
export const authRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get("/auth/google/start", { schema: { tags: ["auth"], hide: true } }, (req, reply) =>
    app.auth.startLogin(req, reply),
  );

  app.get("/auth/google/callback", { schema: { tags: ["auth"], hide: true } }, (req, reply) =>
    app.auth.handleCallback(req, reply),
  );

  // No CSRF check: logging out only clears this browser's cookie.
  app.post(
    "/auth/logout",
    { schema: { tags: ["auth"], response: { 204: z.null() } } },
    async (req, reply) => {
      await app.auth.logout(req, reply);
      return reply.status(204).send(null);
    },
  );

  app.get(
    "/auth/me",
    { preHandler: authenticate, schema: { tags: ["auth"], response: { 200: MeResponse } } },
    async (req) => ({
      user: toUserDto(req.currentUser!.user),
      csrfToken: req.currentUser!.session.csrfToken,
    }),
  );
};

/** Dev-only login picker (§4.4). Registered only when dev login is enabled; otherwise 404 (AC-0.7). */
export const devAuthRoutes: FastifyPluginAsyncZod = async (app) => {
  const dev = app.devLogin;
  if (!dev) return;

  app.get(
    "/auth/dev/users",
    { schema: { hide: true, response: { 200: z.array(DevLoginUser) } } },
    () => dev.listUsers(),
  );

  app.post(
    "/auth/dev/login",
    {
      schema: {
        hide: true,
        body: z.object({ userId: z.string().uuid() }),
        response: { 204: z.null() },
      },
    },
    async (req, reply) => {
      if (!(await dev.login(reply, req.body.userId))) throw AppError.notFound("User not found");
      return reply.status(204).send(null);
    },
  );
};
