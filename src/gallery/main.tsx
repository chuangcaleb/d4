// Every design system component in its states. Served by `pnpm dev` only: not part of the build.
import { StrictMode, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Button, PrimaryButton, PrimaryLink } from "../design-system/button/Button";
import { ErrorList } from "../design-system/error/ErrorList";
import { ErrorPopover } from "../design-system/error/ErrorPopover";
import { LinkButton, LinkSummary } from "../design-system/button/LinkButton";
import { Menu, MenuGroup, MenuItem, MenuLink, MenuSeparator } from "../design-system/popup/Menu";
import { Select } from "../design-system/popup/Select";
import { TextField } from "../design-system/TextField";
import styles from "./gallery.module.css";
import "./variables.css";

const nothing = () => {};

function ExampleItems() {
  return (
    <>
      <MenuItem onSelect={nothing}>Open…</MenuItem>
      <MenuItem onSelect={nothing}>Save as…</MenuItem>
      <MenuItem onSelect={nothing} disabled>
        Disabled item
      </MenuItem>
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

function ExamplePopover() {
  const [anchor, setAnchor] = useState<Element | null>(null);
  return (
    <>
      <span ref={setAnchor}>word</span>
      {anchor && (
        <ErrorPopover anchor={anchor} onClose={nothing}>
          <p>The first error.</p>
          <p>The second error.</p>
        </ErrorPopover>
      )}
    </>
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
        <Example state="As a form field, with one option disabled.">
          <Select
            label="Size"
            hasVisibleLabel
            options={["1×", "2×", "3×"]}
            disabledOptions={["3×"]}
            value="2×"
            onChange={nothing}
          />
        </Example>
      </Component>

      <Component name="Button">
        <Example state="At rest. Point at it for hover, and Tab to it for focus.">
          <Button>Button</Button>
        </Example>
        <Example state="Its popup is open.">
          <Button data-popup-open>Button</Button>
        </Example>
        <Example state="A toggle that is on.">
          <Button aria-pressed>Button</Button>
        </Example>
        <Example state="A pane's main action.">
          <PrimaryButton>Primary button</PrimaryButton>
        </Example>
        <Example state="A main action that can't be taken.">
          <PrimaryButton disabled>Primary button</PrimaryButton>
        </Example>
        <Example state="The page's main action, a link.">
          <PrimaryLink href="#link">Primary link</PrimaryLink>
        </Example>
      </Component>

      <Component name="Text field">
        <Example state="With fixed text after it. Tab to it for focus.">
          <TextField label="File name" suffix=".png" defaultValue="a-new-hope" />
        </Example>
      </Component>

      <Component name="Link button">
        <Example state="On the diagram surface. Point at it for hover, and Tab to it for focus.">
          <div className={styles.diagram}>
            <LinkButton>Link button</LinkButton>
            <details>
              <LinkSummary>Link summary</LinkSummary>
            </details>
          </div>
        </Example>
      </Component>

      <Component name="Error list">
        <Example state="With and without a line. Tab to an error for focus.">
          <ErrorList
            errors={[
              { text: 'missing "version"', onSelect: nothing },
              {
                line: 12,
                text: "An error with a message that is long enough to wrap onto a second line.",
                onSelect: nothing,
              },
            ]}
          />
        </Example>
      </Component>

      <Component name="Error popover">
        <Example state="Open, on a word with two errors.">
          <div className={styles.openPopup}>
            <ExamplePopover />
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
