import { useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { LOGIN_ERROR_MESSAGES, LoginErrorCode, type DevLoginUser } from "@ast/shared";
import { API_BASE, ApiError, api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Button, Field, Panel } from "../components";

/** Sign in with a company Google account (§4.4, §6.0). */
export function Login() {
  const { state, refresh } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const code = LoginErrorCode.safeParse(params.get("error"));
  const error = code.success ? LOGIN_ERROR_MESSAGES[code.data] : null;

  // Dev-only picker: the API answers 404 unless dev login is enabled.
  const [devUsers, setDevUsers] = useState<DevLoginUser[] | null>(null);
  const [devUserId, setDevUserId] = useState("");
  const [devBusy, setDevBusy] = useState(false);
  const [devError, setDevError] = useState<string | null>(null);
  useEffect(() => {
    api<DevLoginUser[]>("GET", "/auth/dev/users")
      .then((users) => {
        setDevUsers(users);
        setDevUserId(users[0]?.id ?? "");
      })
      .catch(() => setDevUsers(null));
  }, []);

  if (state.status === "signed_in") return <Navigate to="/search-strategy" replace />;

  const devLogin = async () => {
    setDevBusy(true);
    setDevError(null);
    try {
      await api("POST", "/auth/dev/login", { userId: devUserId });
      await refresh();
      navigate("/search-strategy", { replace: true });
    } catch (err) {
      setDevError(err instanceof ApiError ? err.message : "Sign-in failed.");
    } finally {
      setDevBusy(false);
    }
  };

  return (
    <main className="antra-login">
      <div className="antra-label">Antra</div>
      <h1>Recruiter AI Sourcing Assistant</h1>
      <Panel>
        {error && (
          <p className="antra-banner" role="alert">
            {error}
          </p>
        )}
        <p className="antra-meta">
          Use your company Google account. Only people your manager has added can sign in.
        </p>
        <a className="antra-btn antra-btn--primary" href={`${API_BASE}/auth/google/start`}>
          Sign in with Google
        </a>
      </Panel>

      {devUsers && (
        <Panel
          title="Development sign-in"
          meta="Only available when DEV_LOGIN=true in development."
        >
          <div style={{ display: "grid", gap: 12 }}>
            <Field
              as="select"
              label="Seeded user"
              value={devUserId}
              onChange={(e) => setDevUserId(e.target.value)}
            >
              {devUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} · {u.role} · {u.email}
                </option>
              ))}
            </Field>
            {devError && (
              <p className="antra-field__error" role="alert">
                {devError}
              </p>
            )}
            <div>
              <Button
                variant="outline"
                loading={devBusy}
                loadingLabel="Signing in…"
                disabled={!devUserId}
                onClick={devLogin}
              >
                Sign in as this user
              </Button>
            </div>
          </div>
        </Panel>
      )}
    </main>
  );
}
