import { useState } from "react";
import { Button, Chip, Field, Panel, Table, Tabs } from "../components";

const TOKENS = [
  ["--antra-canvas", "#F6F6F0", "Page background"],
  ["--antra-card", "#EFEFE6", "Inset fills, assistant bubbles"],
  ["--antra-ink", "#111010", "Text, primary buttons"],
  ["--antra-mid", "#6E6E64", "Labels, meta"],
  ["--antra-red", "#C8252C", "Stat numerals, hover only"],
  ["--antra-teal", "#49C9C3", "Tabs, ticks, focus"],
  ["--antra-hairline", "rgba(17,16,16,.14)", "Borders"],
  ["--antra-teal-quiet", "rgba(73,201,195,.16)", "Info banner, selected chip"],
] as const;

interface SliceRow {
  id: string;
  slice: string;
  tier: string;
  owner: string;
  replyRate: string;
}
const ROWS: SliceRow[] = [
  { id: "1", slice: "Dallas · Java Developer", tier: "Hot", owner: "Riley", replyRate: "18%" },
  { id: "2", slice: "Austin · Java Developer", tier: "Medium", owner: "Sam", replyRate: "12%" },
];

/** Storybook-style page showing the base components (§12 Phase 0, optional). */
export function ComponentGallery() {
  const [tab, setTab] = useState("recruiter_lite");
  const [chips, setChips] = useState(["Java", "Spring Boot", "React"]);
  const [selected, setSelected] = useState(true);
  const [loading, setLoading] = useState(false);

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <header>
        <div className="antra-label">Design system</div>
        <h1>Base components</h1>
        <div className="antra-meta">Antra tokens · docs/DEV_SPEC.md §8</div>
      </header>

      <Panel title="Tokens" meta="CSS variables in src/styles/tokens.css">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
            gap: 12,
          }}
        >
          {TOKENS.map(([name, value, use]) => (
            <div key={name} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span
                aria-hidden
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 4,
                  border: "1px solid var(--antra-hairline)",
                  background: `var(${name})`,
                }}
              />
              <div>
                <div className="antra-mono" style={{ fontSize: 12 }}>
                  {name}
                </div>
                <div className="antra-meta">
                  {value} · {use}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Buttons and stats">
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <Button
            loading={loading}
            loadingLabel="Generating…"
            onClick={() => {
              setLoading(true);
              setTimeout(() => setLoading(false), 1200);
            }}
          >
            Generate search plan
          </Button>
          <Button variant="outline">Copy</Button>
          <Button disabled>Disabled</Button>
          <span className="antra-stat">25%</span>
          <span className="antra-label">Reply rate this week</span>
        </div>
      </Panel>

      <Panel title="Chips">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {chips.map((c) => (
            <Chip key={c} onRemove={() => setChips(chips.filter((x) => x !== c))}>
              {c}
            </Chip>
          ))}
          <Chip selected={selected} onToggle={() => setSelected(!selected)}>
            Selectable
          </Chip>
        </div>
      </Panel>

      <Panel title="Tabs">
        <Tabs
          label="Search string channels"
          value={tab}
          onChange={setTab}
          tabs={[
            {
              id: "recruiter_lite",
              label: "Recruiter Lite",
              content: (
                <code className="antra-mono">
                  ("Java" OR "J2EE") AND ("Spring Boot" OR "SpringBoot")
                </code>
              ),
            },
            {
              id: "linkedin",
              label: "LinkedIn",
              content: (
                <code className="antra-mono">("Java" OR "J2EE") NOT (recruiter OR intern)</code>
              ),
            },
            {
              id: "google_xray",
              label: "Google X-ray",
              content: (
                <code className="antra-mono">site:linkedin.com/in "spring boot" -recruiter</code>
              ),
            },
            {
              id: "github",
              label: "GitHub",
              content: (
                <code className="antra-mono">language:Java location:Dallas followers:&gt;10</code>
              ),
            },
          ]}
        />
      </Panel>

      <Panel title="Fields">
        <div style={{ display: "grid", gap: 16, maxWidth: 480 }}>
          <Field
            as="textarea"
            label="Job description"
            hint="Paste the JD. The plan name is generated from it."
          />
          <Field label="Location" placeholder="Dallas, TX" />
          <Field as="select" label="Work authorization" defaultValue="">
            <option value="">Any</option>
            <option>F-1 OPT</option>
            <option>STEM OPT</option>
          </Field>
          <Field
            label="LinkedIn URL"
            error="Enter a linkedin.com/in/ profile URL"
            defaultValue="foo"
          />
        </div>
      </Panel>

      <Panel title="Table">
        <Table
          columns={[
            { key: "slice", header: "Slice", render: (r: SliceRow) => r.slice },
            { key: "tier", header: "Tier", render: (r) => r.tier },
            { key: "owner", header: "Owner", render: (r) => r.owner },
            {
              key: "reply",
              header: "Reply rate",
              render: (r) => <span className="antra-mono">{r.replyRate}</span>,
            },
          ]}
          rows={ROWS}
          rowKey={(r) => r.id}
        />
      </Panel>

      <div className="antra-banner" role="status">
        Info banner: this candidate is protected by another recruiter until Jan 8.
      </div>
    </div>
  );
}
