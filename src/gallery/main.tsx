// Every design system component in its states. Served by `pnpm dev` only: not part of the build.
import { StrictMode, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Button, PrimaryLink } from "../design-system/Button";
import { ErrorMessage, GoToErrorBanner } from "../design-system/ErrorMessage";
import { Menu, MenuGroup, MenuItem, MenuLink, MenuSeparator } from "../design-system/Menu";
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
      <MenuSeparator />
      <MenuLink href="#link">Link</MenuLink>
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

function Component({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className={styles.component}>
      <h2>{name}</h2>
      <div className={styles.examples}>{children}</div>
    </section>
  );
}

function Example({ state, children }: { state: string; children: ReactNode }) {
  return (
    <div className={styles.example}>
      <p>{state}</p>
      {children}
    </div>
  );
}

function Gallery() {
  return (
    <div className={styles.gallery}>
      <h1>Component gallery</h1>

      <Component name="Menu">
        <Example state="Open.">
          <div className={styles.openPopup}>
            <Menu label="Open menu" defaultOpen modal={false}>
              <ExampleItems />
            </Menu>
          </div>
        </Example>
        <Example state="Closed. Arrow keys or the pointer highlight an item.">
          <Menu label="Menu">
            <ExampleItems />
          </Menu>
        </Example>
      </Component>

      <Component name="Select">
        <Example state="Open. The current option is checked.">
          <div className={styles.openPopup}>
            <ExampleSelect label="Open select" startsOpen />
          </div>
        </Example>
        <Example state="Closed. Arrow keys or the pointer highlight an option.">
          <ExampleSelect label="Select" />
        </Example>
      </Component>

      <Component name="Button">
        <Example state="At rest. Point at it for hover, and Tab to it for focus.">
          <Button>Button</Button>
        </Example>
        <Example state="Its popup is open.">
          <Button data-popup-open>Button</Button>
        </Example>
        <Example state="Pressed: the current one of a few choices.">
          <Button aria-pressed>Button</Button>
        </Example>
        <Example state="The page's main action, a link.">
          <PrimaryLink href="#link">Primary link</PrimaryLink>
        </Example>
      </Component>

      <Component name="Error message">
        <Example state="In full, on the source surface. Tab to it for focus.">
          <div className={styles.source}>
            <ErrorMessage>A short error.</ErrorMessage>
          </div>
        </Example>
        <Example state="Too long to show at once, so it scrolls.">
          <div className={styles.source}>
            <ErrorMessage>{longError.join("\n")}</ErrorMessage>
          </div>
        </Example>
        <Example state="The banner that leads to it, on the diagram surface.">
          <div className={styles.diagram}>
            <GoToErrorBanner actionLabel="Go to Source" onAction={nothing}>
              The source has an error.
            </GoToErrorBanner>
          </div>
        </Example>
      </Component>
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
