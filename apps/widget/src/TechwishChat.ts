/**
 * `<techwish-chat campaign="slug" lang="en">` — chatbot Web Component (§7.4).
 * Phase 0 ships the element shell; the chat flow against `/api/v1/public/chat/*`
 * is implemented in Phase 8. Works in an iframe-free host page (shadow DOM
 * isolates styles in both directions).
 */
export class TechwishChat extends HTMLElement {
  static readonly tagName = "techwish-chat";
  static get observedAttributes() {
    return ["campaign", "lang", "api-base"];
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  get campaign(): string {
    return this.getAttribute("campaign") ?? "";
  }

  get language(): "en" | "zh" {
    return this.getAttribute("lang") === "zh" ? "zh" : "en";
  }

  /** API origin + prefix; defaults to same-origin `/api/v1`. */
  get apiBase(): string {
    return this.getAttribute("api-base") ?? "/api/v1";
  }

  connectedCallback() {
    this.render();
  }

  attributeChangedCallback() {
    if (this.isConnected) this.render();
  }

  private render() {
    const root = this.shadowRoot;
    if (!root) return;
    root.innerHTML = `
      <style>
        :host { display: block; font-family: "IBM Plex Sans", system-ui, sans-serif; color: #111010;
                background: #f6f6f0; border: 1px solid rgba(17,16,16,.14); border-radius: 6px; padding: 16px; }
        .label { font: 11px "IBM Plex Mono", ui-monospace, monospace; letter-spacing: .08em; text-transform: uppercase; color: #6e6e64; }
      </style>
      <div class="label">Chat</div>
      <div part="body" data-campaign="${escapeAttr(this.campaign)}" data-lang="${this.language}"></div>
    `;
  }
}

function escapeAttr(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

export function defineTechwishChat(registry: CustomElementRegistry = customElements) {
  if (!registry.get(TechwishChat.tagName)) registry.define(TechwishChat.tagName, TechwishChat);
}
