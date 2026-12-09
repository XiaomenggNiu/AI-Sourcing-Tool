import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ApiErrorBody } from "@ast/shared";
import { API_PREFIX } from "../src/app";
import { AppError } from "../src/errors";
import { buildTestApp } from "./helpers/app";
import { testEnv } from "./helpers/env";
import { memoryRepos } from "./helpers/memoryRepos";

let app: FastifyInstance;
let dbUp = true;

beforeAll(async () => {
  app = await buildTestApp(testEnv(), memoryRepos().repos, {
    dbUp: () => dbUp,
    // Test-only routes exercising the error handler.
    beforeReady: (a) => {
      a.get("/boom", async () => {
        throw new Error("secret internal detail");
      });
      a.get("/app-error", async () => {
        throw AppError.badRequest("FIELD_NOT_WRITABLE", "name is not writable", { field: "name" });
      });
      a.post("/validated", { schema: { body: z.object({ n: z.number() }) } }, async () => ({
        ok: true,
      }));
    },
  });
});
afterAll(() => app.close());

describe("API app", () => {
  it("GET /api/v1/health reports db and llm", async () => {
    dbUp = true;
    const res = await app.inject({ method: "GET", url: `${API_PREFIX}/health` });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok", db: "up", llm: "mock" });
    dbUp = false;
    expect((await app.inject({ method: "GET", url: `${API_PREFIX}/health` })).json().status).toBe(
      "degraded",
    );
  });

  it("unknown routes return the error envelope (§6)", async () => {
    const res = await app.inject({ method: "GET", url: `${API_PREFIX}/nope` });
    expect(res.statusCode).toBe(404);
    expect(ApiErrorBody.parse(res.json()).error.code).toBe("NOT_FOUND");
  });

  it("AppError maps to status, code, message and details", async () => {
    const res = await app.inject({ method: "GET", url: "/app-error" });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({
      error: {
        code: "FIELD_NOT_WRITABLE",
        message: "name is not writable",
        details: { field: "name" },
      },
    });
  });

  it("zod validation failures return 400 VALIDATION_ERROR", async () => {
    const res = await app.inject({ method: "POST", url: "/validated", payload: { n: "x" } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("VALIDATION_ERROR");
  });

  it("unexpected errors return 500 without leaking internals", async () => {
    const res = await app.inject({ method: "GET", url: "/boom" });
    expect(res.statusCode).toBe(500);
    expect(res.json().error.code).toBe("INTERNAL");
    expect(res.body).not.toContain("secret internal detail");
  });

  it("serves an OpenAPI document generated from zod schemas", async () => {
    const res = await app.inject({ method: "GET", url: `${API_PREFIX}/openapi.json` });
    expect(res.statusCode).toBe(200);
    const doc = res.json();
    expect(doc.openapi).toMatch(/^3\./);
    expect(doc.paths[`${API_PREFIX}/health`]).toBeDefined();
  });
});
