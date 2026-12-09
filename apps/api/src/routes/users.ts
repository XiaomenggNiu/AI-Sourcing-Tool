import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { CreateUserBody, ListQuery, UpdateUserBody, UserDto, listResponse } from "@ast/shared";
import { authenticate, requireRole, userOf } from "../auth";
import { UsersService } from "../services/users";

/** Admin › Users (§6.8): add by company email, deactivate, role, Lite seat, InMail quota. Admin only. */
export const userRoutes: FastifyPluginAsyncZod = async (app) => {
  const users = new UsersService(app.deps.repos, app.deps.env.ALLOWED_GOOGLE_DOMAIN ?? "");
  const guard = { preHandler: [authenticate, requireRole("admin")] };
  const Params = z.object({ id: z.string().uuid() });

  app.get(
    "/users",
    {
      ...guard,
      schema: {
        tags: ["users"],
        querystring: ListQuery.extend({ active: z.enum(["true", "false"]).optional() }),
        response: { 200: listResponse(UserDto) },
      },
    },
    (req) =>
      users.list({
        cursor: req.query.cursor,
        limit: req.query.limit,
        active: req.query.active === undefined ? undefined : req.query.active === "true",
      }),
  );

  app.get(
    "/users/:id",
    { ...guard, schema: { tags: ["users"], params: Params, response: { 200: UserDto } } },
    (req) => users.get(req.params.id),
  );

  app.post(
    "/users",
    { ...guard, schema: { tags: ["users"], body: CreateUserBody, response: { 201: UserDto } } },
    async (req, reply) => reply.status(201).send(await users.create(userOf(req).id, req.body)),
  );

  app.patch(
    "/users/:id",
    {
      ...guard,
      schema: { tags: ["users"], params: Params, body: UpdateUserBody, response: { 200: UserDto } },
    },
    (req) => users.update(userOf(req).id, req.params.id, req.body),
  );
};
