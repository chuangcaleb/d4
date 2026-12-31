import { Menu as Base } from "@base-ui/react/menu";
import type { ReactNode } from "react";
import { Button } from "./Button";
import popup from "./popup.module.css";

interface MenuProps {
  /** The text of the button that opens the menu. */
  label: string;
  children: ReactNode;
  defaultOpen?: boolean;
  /** Set to false to leave the rest of the page usable while open. */
  modal?: boolean;
}

/** A button that opens a list of actions. */
export function Menu({ label, children, ...rootProps }: MenuProps) {
  return (
    <Base.Root {...rootProps}>
      <Base.Trigger render={<Button />}>
        {label}
        <span aria-hidden="true">▾</span>
      </Base.Trigger>
      <Base.Portal>
        <Base.Positioner className={popup.positioner} align="start" collisionPadding={0}>
          <Base.Popup className={popup.popup}>{children}</Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}

export function MenuItem({ onSelect, children }: { onSelect: () => void; children: ReactNode }) {
  return (
    <Base.Item className={popup.item} onClick={onSelect}>
      {children}
    </Base.Item>
  );
}

export function MenuLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Base.LinkItem className={popup.item} href={href} closeOnClick>
      {children}
    </Base.LinkItem>
  );
}

export function MenuGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Base.Group>
      <Base.GroupLabel className={popup.groupLabel}>{label}</Base.GroupLabel>
      {children}
    </Base.Group>
  );
}

export function MenuSeparator() {
  return <Base.Separator className={popup.separator} />;
}
