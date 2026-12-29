import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import source from "../examples/a-new-hope.yaml?raw";
import "./style.css";
import { readTimeline, TimelineError } from "./timeline";
import { TimelineView } from "./TimelineView";

function render(): ReactNode {
  try {
    return <TimelineView timeline={readTimeline(source)} />;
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

createRoot(document.getElementById("root")!).render(<StrictMode>{render()}</StrictMode>);
