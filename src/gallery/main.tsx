// Every design system component in its states. Served by `pnpm dev` only: not part of the build.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "../design-system/Button";
import { Menu, MenuGroup, MenuItem, MenuSeparator } from "../design-system/Menu";
import styles from "./gallery.module.css";

const nothing = () => {};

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

function Gallery() {
  return (
    <div className={styles.gallery}>
      <h1>Component gallery</h1>

      <h2>Menu</h2>
      {/* The open one comes first: lower down the window it would flip up over other examples. */}
      <p>Open.</p>
      <div className={styles.openMenu}>
        <Menu label="Open menu" defaultOpen modal={false}>
          <ExampleItems />
        </Menu>
      </div>
      <p>Closed. Arrow keys or the pointer highlight an item.</p>
      <Menu label="Menu">
        <ExampleItems />
      </Menu>

      <h2>Button</h2>
      <p>At rest. Point at it for hover, and Tab to it for focus.</p>
      <Button>Button</Button>
      <p>Its popup is open.</p>
      <Button data-popup-open>Button</Button>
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
