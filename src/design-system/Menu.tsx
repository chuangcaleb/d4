import { Menu as Base } from "@base-ui/react/menu";
import type { ReactNode, RefObject } from "react";
import { Button } from "./Button";
import popup from "./popup.module.css";

interface MenuProps {
  /** The text of the button that opens the menu. */
  label: string;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
  defaultOpen?: boolean;
  /** Set to false to leave the rest of the page usable while open. */
  modal?: boolean;
}

/** A button that opens a list of actions. */
export function Menu({ label, buttonRef, children, ...rootProps }: MenuProps) {
  return (
    <Base.Root {...rootProps}>
      <Base.Trigger ref={buttonRef} render={<Button />}>
        {label}
        <span aria-hidden="true">▾</span>
      </Base.Trigger>
      <Base.Portal>
        <Base.Positioner className={popup.positioner} align="start" collisionPadding={0}>
          <Base.Popup
            className={popup.popup}
            // When an action removes the button, Base UI would focus an unrelated control.
            finalFocus={() => buttonRef?.current !== null}
          >
            {children}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}

interface MenuItemProps {
  onSelect: () => void;
  disabled?: boolean;
  children: ReactNode;
}

export function MenuItem({ onSelect, disabled = false, children }: MenuItemProps) {
  return (
    <Base.Item className={popup.item} onClick={onSelect} disabled={disabled}>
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
