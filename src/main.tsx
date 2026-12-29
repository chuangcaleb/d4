import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import aNewHope from "../examples/a-new-hope.yaml?raw";
import saveTheCat from "../examples/save-the-cat.yaml?raw";
import "./style.css";
import { readTimeline, TimelineError } from "./timeline";
import { TimelineView } from "./TimelineView";

const storyCircle = { key: "story-circle", name: "Story Circle", source: aNewHope };
const examples = [storyCircle, { key: "save-the-cat", name: "Save the Cat", source: saveTheCat }];

const requested = new URLSearchParams(location.search).get("example");
const example = examples.find(({ key }) => key === requested) ?? storyCircle;

function render(): ReactNode {
  try {
    return <TimelineView timeline={readTimeline(example.source)} />;
  } catch (error) {
    if (!(error instanceof TimelineError)) throw error;
    return (
      <div role="alert">
        <h1>Can't draw this timeline</h1>
        <pre className="error">{error.message}</pre>
      </div>
    );
  }
}

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element");

createRoot(root).render(
  <StrictMode>
    <nav aria-label="Examples">
      <ul>
        {examples.map(({ key, name }) => (
          <li key={key}>
            <a href={`?example=${key}`} aria-current={key === example.key ? "page" : undefined}>
              {name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
    {render()}
  </StrictMode>,
);
