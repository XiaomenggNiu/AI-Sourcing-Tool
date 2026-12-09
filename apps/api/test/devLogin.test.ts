import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildTestApp, cookieHeader } from "./helpers/app";
import { TEST_DOMAIN, testEnv } from "./helpers/env";
import { memoryRepos } from "./helpers/memoryRepos";

const API = "/api/v1";
const prodEnv = {
  NODE_ENV: "production",
  DEV_LOGIN: "true",
  GOOGLE_CLIENT_ID: "id",
  GOOGLE_CLIENT_SECRET: "secret",
  GOOGLE_REDIRECT_URI: "https://sourcing.example/api/v1/auth/google/callback",
};

describe("DevLoginProvider (§4.4)", () => {
  let app: FastifyInstance | undefined;
  afterEach(() => app?.close());

  it("AC-0.7: with production config the dev login routes return 404", async () => {
    const { repos, users } = memoryRepos([
      { email: `riley@${TEST_DOMAIN}`, name: "Riley", role: "recruiter" } as never,
    ]);
    app = await buildTestApp(testEnv(prodEnv), repos);
    const id = [...users.keys()][0]!;
    expect((await app.inject({ method: "GET", url: `${API}/auth/dev/users` })).statusCode).toBe(
      404,
    );
    const login = await app.inject({
      method: "POST",
      url: `${API}/auth/dev/login`,
      payload: { userId: id },
    });
    expect(login.statusCode).toBe(404);
    expect(login.cookies).toHaveLength(0);
  });

  it("is also off in development unless DEV_LOGIN=true, and in test", async () => {
    app = await buildTestApp(testEnv({ NODE_ENV: "development" }), memoryRepos().repos);
    expect((await app.inject({ method: "GET", url: `${API}/auth/dev/users` })).statusCode).toBe(
      404,
    );
    await app.close();
    app = await buildTestApp(testEnv({ DEV_LOGIN: "true" }), memoryRepos().repos);
    expect((await app.inject({ method: "GET", url: `${API}/auth/dev/users` })).statusCode).toBe(
      404,
    );
  });

  it("in development with DEV_LOGIN=true, lists active users and signs in as one", async () => {
    const { repos, users } = memoryRepos([
      { email: `riley@${TEST_DOMAIN}`, name: "Riley", role: "recruiter" },
      { email: `gone@${TEST_DOMAIN}`, name: "Gone", role: "recruiter", active: false },
    ] as never);
    app = await buildTestApp(testEnv({ NODE_ENV: "development", DEV_LOGIN: "true" }), repos);
    const list = await app.inject({ method: "GET", url: `${API}/auth/dev/users` });
    expect(list.json().map((u: { name: string }) => u.name)).toEqual(["Riley"]);

    const riley = [...users.values()].find((u) => u.name === "Riley")!;
    const login = await app.inject({
      method: "POST",
      url: `${API}/auth/dev/login`,
      payload: { userId: riley.id },
    });
    expect(login.statusCode).toBe(204);
    const me = await app.inject({
      method: "GET",
      url: `${API}/auth/me`,
      headers: { cookie: cookieHeader(login) },
    });
    expect(me.json().user.name).toBe("Riley");

    const gone = [...users.values()].find((u) => u.name === "Gone")!;
    expect(
      (
        await app.inject({
          method: "POST",
          url: `${API}/auth/dev/login`,
          payload: { userId: gone.id },
        })
      ).statusCode,
    ).toBe(404);
  });
});
