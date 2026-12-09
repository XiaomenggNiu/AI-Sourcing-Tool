import { Outlet, Route, Routes, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { RequireAuth } from "./auth/RequireAuth";
import { Button, Nav } from "./components";
import { ComponentGallery } from "./pages/ComponentGallery";
import { Login } from "./pages/Login";
import { Placeholder } from "./pages/Placeholder";

function Account() {
  const { state, logout } = useAuth();
  const navigate = useNavigate();
  if (state.status !== "signed_in") return null;
  return (
    <>
      <span className="antra-meta">
        {state.user.name} · {state.user.role}
      </span>
      <Button
        variant="outline"
        onClick={async () => {
          await logout();
          navigate("/login", { replace: true });
        }}
      >
        Sign out
      </Button>
    </>
  );
}

function Shell() {
  return (
    <RequireAuth>
      <Nav account={<Account />} />
      <main className="antra-page">
        <Outlet />
      </main>
    </RequireAuth>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route element={<Shell />}>
        <Route index element={<Placeholder title="Today" phase={7} />} />
        <Route path="search-strategy" element={<Placeholder title="Search strategy" phase={2} />} />
        <Route path="messages" element={<Placeholder title="Messages" phase={4} />} />
        <Route path="outreach" element={<Placeholder title="Outreach" phase={5} />} />
        <Route path="content" element={<Placeholder title="Content" phase="P1" />} />
        <Route
          path="apply-preview"
          element={<Placeholder title="Apply page preview" phase={8} />}
        />
        <Route path="dev/components" element={<ComponentGallery />} />
        <Route path="*" element={<Placeholder title="Page not found" />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
