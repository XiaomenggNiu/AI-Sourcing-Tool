import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { CSRF_HEADER, LOGIN_ERROR_MESSAGES, LoginErrorCode, type UserDto } from "@ast/shared";
import { AuthProvider } from "./AuthContext";
import { AppRoutes } from "../App";

const user: UserDto = {
  id: "00000000-0000-4000-8000-000000000003",
  email: "riley@antra.test",
  name: "Riley Recruiter",
  role: "recruiter",
  active: true,
  hasLiteSeat: true,
  inmailMonthlyQuota: 30,
  lastLoginAt: null,
  createdAt: "2026-12-01T00:00:00.000Z",
};

type Handler = (init: RequestInit | undefined) => { status: number; body?: unknown };
let routes: Record<string, Handler>;
let calls: { key: string; init?: RequestInit }[];

const json = (status: number, body?: unknown) => ({ status, body });
const unauthorized = () =>
  json(401, { error: { code: "UNAUTHORIZED", message: "Please sign in." } });
const notFound = () => json(404, { error: { code: "NOT_FOUND", message: "Route not found" } });

beforeEach(() => {
  calls = [];
  routes = { "GET /api/v1/auth/me": unauthorized, "GET /api/v1/auth/dev/users": notFound };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const key = `${init?.method ?? "GET"} ${url}`;
      calls.push({ key, init });
      const handler = routes[key] ?? notFound;
      const { status, body } = handler(init);
      return new Response(status === 204 ? null : JSON.stringify(body ?? null), { status });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

function renderAt(path: string) {
  return render(
    <MemoryRouter
      initialEntries={[path]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe("login flow (web)", () => {
  it("sends signed-out users to the login page with a Google sign-in link", async () => {
    renderAt("/search-strategy");
    const link = await screen.findByRole("link", { name: "Sign in with Google" });
    expect(link).toHaveAttribute("href", "/api/v1/auth/google/start");
    expect(screen.queryByText("Development sign-in")).not.toBeInTheDocument();
  });

  it.each(LoginErrorCode.options)("shows the message for ?error=%s", async (code) => {
    renderAt(`/login?error=${code}`);
    expect(await screen.findByRole("alert")).toHaveTextContent(LOGIN_ERROR_MESSAGES[code]);
  });

  it("uses the exact spec wording for rejected logins (AC-0.2, AC-0.3)", () => {
    expect(LOGIN_ERROR_MESSAGES.domain_not_allowed).toBe(
      "Please sign in with your company Google account.",
    );
    expect(LOGIN_ERROR_MESSAGES.not_provisioned).toBe(
      "Your account hasn't been set up yet. Ask your manager to add you.",
    );
  });

  it("ignores unknown error codes", async () => {
    renderAt("/login?error=<script>");
    await screen.findByRole("link", { name: "Sign in with Google" });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the app with the user's name when signed in, and signs out", async () => {
    routes["GET /api/v1/auth/me"] = () => json(200, { user, csrfToken: "csrf-123" });
    routes["POST /api/v1/auth/logout"] = () => json(204);
    renderAt("/search-strategy");
    expect(await screen.findByText("Riley Recruiter · recruiter")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Search strategy" })).toBeInTheDocument();

    routes["GET /api/v1/auth/me"] = unauthorized;
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("link", { name: "Sign in with Google" })).toBeInTheDocument();
    const logout = calls.find((c) => c.key === "POST /api/v1/auth/logout")!;
    expect(new Headers(logout.init?.headers).get(CSRF_HEADER)).toBe("csrf-123");
  });

  it("offers the dev picker only when the API exposes it, and signs in through it", async () => {
    let signedIn = false;
    routes["GET /api/v1/auth/dev/users"] = () =>
      json(200, [{ id: user.id, name: user.name, email: user.email, role: user.role }]);
    routes["POST /api/v1/auth/dev/login"] = () => {
      signedIn = true;
      return json(204);
    };
    routes["GET /api/v1/auth/me"] = () =>
      signedIn ? json(200, { user, csrfToken: "t" }) : unauthorized();
    renderAt("/login");
    await userEvent.click(await screen.findByRole("button", { name: "Sign in as this user" }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Search strategy" })).toBeInTheDocument(),
    );
    const post = calls.find((c) => c.key === "POST /api/v1/auth/dev/login")!;
    expect(JSON.parse(post.init!.body as string)).toEqual({ userId: user.id });
  });
});
