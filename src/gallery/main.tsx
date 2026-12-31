// Every design system component in its states. Served by `pnpm dev` only: not part of the build.
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "../design-system/Button";
import { ErrorMessage, ErrorWarning } from "../design-system/ErrorMessage";
import { Menu, MenuGroup, MenuItem, MenuSeparator } from "../design-system/Menu";
import { Select } from "../design-system/Select";
import styles from "./gallery.module.css";

const nothing = () => {};
const longError = Array.from({ length: 12 }, (_, line) => `Line ${line + 1} of a long error.`);

function ExampleItems() {
  return (
    <>
      <MenuItem onSelect={nothing}>Open…</MenuItem>
      <MenuItem onSelect={nothing}>Save as…</MenuItem>
      <MenuSeparator />
      <MenuGroup label="Group label">
        <MenuItem onSelect={nothing}>Grouped item</MenuItem>
      </MenuGroup>
    </>
  );
}

function ExampleSelect({ label, startsOpen = false }: { label: string; startsOpen?: boolean }) {
  const [value, setValue] = useState("Second option");
  return (
    <Select
      label={label}
      options={["First option", "Second option", "Third option"]}
      value={value}
      onChange={setValue}
      defaultOpen={startsOpen}
      modal={!startsOpen}
    />
  );
}

function Gallery() {
  return (
    <div className={styles.gallery}>
      <h1>Component gallery</h1>

      <h2>Menu</h2>
      {/* The open one comes first: lower down the window it would flip up over other examples. */}
      <p>Open.</p>
      <div className={styles.openPopup}>
        <Menu label="Open menu" defaultOpen modal={false}>
          <ExampleItems />
        </Menu>
      </div>
      <p>Closed. Arrow keys or the pointer highlight an item.</p>
      <Menu label="Menu">
        <ExampleItems />
      </Menu>

      <h2>Select</h2>
      <p>Open. The current option is checked.</p>
      <div className={styles.openPopup}>
        <ExampleSelect label="Open select" startsOpen />
      </div>
      <p>Closed. Arrow keys or the pointer highlight an option.</p>
      <ExampleSelect label="Select" />

      <h2>Button</h2>
      <p>At rest. Point at it for hover, and Tab to it for focus.</p>
      <Button>Button</Button>
      <p>Its popup is open.</p>
      <Button data-popup-open>Button</Button>

      <h2>Error message</h2>
      <p>In full, on the source surface. Tab to it for focus.</p>
      <div className={styles.source}>
        <ErrorMessage>A short error.</ErrorMessage>
      </div>
      <p>Too long to show at once, so it scrolls.</p>
      <div className={styles.source}>
        <ErrorMessage>{longError.join("\n")}</ErrorMessage>
      </div>
      <p>The warning that leads to it, on the diagram surface.</p>
      <div className={styles.diagram}>
        <ErrorWarning actionLabel="Go to Editor" onAction={nothing}>
          The source has an error.
        </ErrorWarning>
      </div>
    </div>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("gallery.html has no #root element");

createRoot(root).render(
  <StrictMode>
    <Gallery />
  </StrictMode>,
);
