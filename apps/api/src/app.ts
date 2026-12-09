import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import swagger from "@fastify/swagger";
import cookie from "@fastify/cookie";
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import { ErrorCode, type ApiErrorBody } from "@ast/shared";
import type { AuthProvider, DevLoginProvider } from "./auth";
import type { Env } from "./config/env";
import { AppError } from "./errors";
import type { LLMClient } from "./llm";
import type { Repositories } from "./repositories";
import { authRoutes, devAuthRoutes } from "./routes/auth";
import { healthRoutes } from "./routes/health";
import { settingsRoutes } from "./routes/settings";
import { userRoutes } from "./routes/users";

export const API_PREFIX = "/api/v1";

/** Dependencies are injected so tests can supply fakes (mock LLM, test DB). */
export interface AppDeps {
  env: Env;
  llm: LLMClient;
  repos: Repositories;
  auth: AuthProvider;
  /** Only set when dev login is enabled (development + DEV_LOGIN=true). */
  devLogin: DevLoginProvider | null;
  /** Returns true when the database answers. */
  dbPing: () => Promise<boolean>;
}

export async function buildApp(
  deps: AppDeps,
  opts: { logger?: FastifyServerOptions["logger"] } = {},
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: opts.logger ?? false,
    // §11: no candidate PII in logs — log route + status only.
    disableRequestLogging: false,
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(swagger, {
    openapi: {
      info: { title: "Recruiter AI Sourcing Assistant API", version: "0.0.0" },
      servers: [{ url: "/" }],
    },
    transform: jsonSchemaTransform,
  });

  app.decorate("deps", deps);
  app.decorate("auth", deps.auth);
  app.decorate("devLogin", deps.devLogin);
  app.decorateRequest("currentUser", null);

  await app.register(cookie, { secret: deps.env.SESSION_SECRET });

  app.setErrorHandler((err, req, reply) => {
    if (hasZodFastifySchemaValidationErrors(err)) {
      return reply
        .status(400)
        .send(errorBody(ErrorCode.VALIDATION_ERROR, "Request validation failed", err.validation));
    }
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send(errorBody(err.code, err.message, err.details));
    }
    const e =
      err instanceof Error ? (err as Error & { statusCode?: number }) : new Error(String(err));
    const status = (e as { statusCode?: number }).statusCode;
    if (status && status >= 400 && status < 500) {
      const code = status === 429 ? ErrorCode.RATE_LIMITED : ErrorCode.VALIDATION_ERROR;
      return reply.status(status).send(errorBody(code, e.message));
    }
    req.log.error({ err: { name: e.name, message: e.message } }, "unhandled error");
    return reply
      .status(500)
      .send(errorBody(ErrorCode.INTERNAL, "Something went wrong. Please try again."));
  });

  app.setNotFoundHandler((_req, reply) => {
    reply.status(404).send(errorBody(ErrorCode.NOT_FOUND, "Route not found"));
  });

  await app.register(healthRoutes, { prefix: API_PREFIX });
  await app.register(authRoutes, { prefix: API_PREFIX });
  await app.register(devAuthRoutes, { prefix: API_PREFIX });
  await app.register(userRoutes, { prefix: API_PREFIX });
  await app.register(settingsRoutes, { prefix: API_PREFIX });

  app.get(`${API_PREFIX}/openapi.json`, { schema: { hide: true } }, async () => app.swagger());

  return app;
}

export function errorBody(code: string, message: string, details?: unknown): ApiErrorBody {
  return { error: { code, message, ...(details === undefined ? {} : { details }) } };
}

declare module "fastify" {
  interface FastifyInstance {
    deps: AppDeps;
    auth: AuthProvider;
    devLogin: DevLoginProvider | null;
  }
}
