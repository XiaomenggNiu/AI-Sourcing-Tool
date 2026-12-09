import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { Button, Chip, Field, Nav, Table, Tabs } from "./index";

describe("Button", () => {
  it("renders a real button, primary by default", () => {
    render(<Button>Go</Button>);
    const btn = screen.getByRole("button", { name: "Go" });
    expect(btn).toHaveClass("antra-btn--primary");
    expect(btn).toHaveAttribute("type", "button");
  });

  it("is disabled with a loading label while in flight (§7.5)", async () => {
    const onClick = vi.fn();
    render(
      <Button loading loadingLabel="Saving…" onClick={onClick}>
        Save
      </Button>,
    );
    const btn = screen.getByRole("button", { name: "Saving…" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    await userEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("Chip", () => {
  it("toggle chips expose aria-pressed", async () => {
    const onToggle = vi.fn();
    render(
      <Chip selected onToggle={onToggle}>
        Java
      </Chip>,
    );
    const chip = screen.getByRole("button", { name: "Java" });
    expect(chip).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(chip);
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it("remove control has an accessible label", async () => {
    const onRemove = vi.fn();
    render(<Chip onRemove={onRemove}>React</Chip>);
    await userEvent.click(screen.getByRole("button", { name: "Remove React" }));
    expect(onRemove).toHaveBeenCalledOnce();
  });
});

describe("Tabs", () => {
  function Harness() {
    const [v, setV] = useState("a");
    return (
      <Tabs
        label="Channels"
        value={v}
        onChange={setV}
        tabs={[
          { id: "a", label: "Recruiter Lite", content: "lite content" },
          { id: "b", label: "LinkedIn", content: "linkedin content" },
        ]}
      />
    );
  }

  it("switches panels on click and with arrow keys", async () => {
    render(<Harness />);
    expect(screen.getByRole("tabpanel")).toHaveTextContent("lite content");
    await userEvent.click(screen.getByRole("tab", { name: "LinkedIn" }));
    expect(screen.getByRole("tab", { name: "LinkedIn" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("linkedin content");
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Recruiter Lite" })).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("lite content");
  });
});

describe("Table", () => {
  it("renders headers, rows and an empty state", () => {
    const cols = [{ key: "n", header: "Name", render: (r: { n: string }) => r.n }];
    const { rerender } = render(
      <Table columns={cols} rows={[{ n: "Alex" }]} rowKey={(r) => r.n} />,
    );
    expect(screen.getByRole("columnheader", { name: "Name" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Alex" })).toBeInTheDocument();
    rerender(<Table columns={cols} rows={[]} rowKey={(r) => r.n} empty="No records yet." />);
    expect(screen.getByText("No records yet.")).toBeInTheDocument();
  });
});

describe("Field", () => {
  it("associates label, hint and error with the control", () => {
    render(<Field label="Location" hint="City, state" error="Required" />);
    const input = screen.getByLabelText("Location");
    expect(input).toHaveAccessibleDescription("City, state Required");
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("supports textarea and select", () => {
    render(
      <>
        <Field as="textarea" label="JD" />
        <Field as="select" label="Mode">
          <option>Campus</option>
        </Field>
      </>,
    );
    expect(screen.getByLabelText("JD").tagName).toBe("TEXTAREA");
    expect(screen.getByLabelText("Mode").tagName).toBe("SELECT");
  });
});

describe("Nav", () => {
  it("lists screens in spec order and marks the current page", () => {
    render(
      <MemoryRouter
        initialEntries={["/messages"]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Nav />
      </MemoryRouter>,
    );
    const links = screen.getAllByRole("link").map((a) => a.textContent);
    expect(links).toEqual([
      "Today",
      "Search strategy",
      "Messages",
      "Outreach",
      "ContentP1",
      "Apply page preview",
    ]);
    expect(screen.getByRole("link", { name: "Messages" })).toHaveAttribute("aria-current", "page");
  });
});
