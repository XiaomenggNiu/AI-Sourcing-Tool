import { Link } from "react-router-dom";
import { Panel } from "../components";

export function Placeholder({ title, phase }: { title: string; phase?: number | string }) {
  return (
    <div>
      <div className="antra-label">Recruiter AI Sourcing Assistant</div>
      <h1>{title}</h1>
      <Panel>
        <p className="antra-meta">
          {phase === undefined
            ? "This page doesn't exist."
            : `This screen is built in ${typeof phase === "number" ? `Phase ${phase}` : phase} of the development spec.`}
        </p>
        <Link to="/dev/components">View base components</Link>
      </Panel>
    </div>
  );
}
