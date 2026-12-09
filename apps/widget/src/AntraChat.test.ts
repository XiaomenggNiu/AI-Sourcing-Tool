import { describe, expect, it } from "vitest";
import "./index";
import { AntraChat } from "./AntraChat";

describe("<antra-chat>", () => {
  it("registers the custom element once", async () => {
    expect(customElements.get("antra-chat")).toBe(AntraChat);
    const mod = await import("./AntraChat");
    expect(() => mod.defineAntraChat()).not.toThrow();
  });

  it("reads campaign, language and api base from attributes", () => {
    const el = document.createElement("antra-chat") as AntraChat;
    el.setAttribute("campaign", 'handshake"<x>');
    el.setAttribute("lang", "zh");
    document.body.append(el);
    expect(el.campaign).toBe('handshake"<x>');
    expect(el.language).toBe("zh");
    expect(el.apiBase).toBe("/api/v1");
    const body = el.shadowRoot!.querySelector("[part=body]")!;
    expect(body.getAttribute("data-campaign")).toBe('handshake"<x>');
    expect(body.getAttribute("data-lang")).toBe("zh");
    el.setAttribute("lang", "fr");
    expect(el.language).toBe("en");
  });
});
