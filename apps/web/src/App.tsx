import { Outlet, Route, Routes } from "react-router-dom";
import { Nav } from "./components";
import { ComponentGallery } from "./pages/ComponentGallery";
import { Placeholder } from "./pages/Placeholder";

function Shell() {
  return (
    <>
      <Nav />
      <main className="antra-page">
        <Outlet />
      </main>
    </>
  );
}

export function App() {
  return (
    <Routes>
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
