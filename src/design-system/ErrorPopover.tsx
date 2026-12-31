import { Tooltip } from "@base-ui/react/tooltip";
import type { ReactNode } from "react";
import styles from "./ErrorPopover.module.css";

interface ErrorPopoverProps {
  anchor: Element;
  children: ReactNode;
  onClose: () => void;
  onPointerMove?: () => void;
  onPointerLeave?: () => void;
}

export function ErrorPopover({ anchor, children, onClose, ...pointerProps }: ErrorPopoverProps) {
  return (
    <Tooltip.Root open onOpenChange={(open) => !open && onClose()}>
      <Tooltip.Portal>
        <Tooltip.Positioner
          anchor={anchor}
          side="bottom"
          align="start"
          className={styles.positioner}
        >
          <Tooltip.Popup className={styles.popup} {...pointerProps}>
            {children}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
