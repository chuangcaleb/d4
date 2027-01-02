import { useRef, useState, type ChangeEvent, type RefObject } from "react";
import { Menu, MenuGroup, MenuItem, MenuLink, MenuSeparator } from "../design-system/popup/Menu";
import { templates } from "../draft/templates";

interface FileMenuProps {
  /** Receives the source of an opened file or a chosen Template. */
  onLoad: (source: string) => void;
  onSaveAs: () => void;
  onExport: (() => void) | undefined;
  canExpandPreset: () => boolean;
  onExpandPreset: () => void;
  buttonRef: RefObject<HTMLButtonElement | null>;
}

export function FileMenu({
  onLoad,
  onSaveAs,
  onExport,
  canExpandPreset,
  onExpandPreset,
  buttonRef,
}: FileMenuProps) {
  const [isPresetExpandable, setIsPresetExpandable] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const openFile = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    target.value = "";
    if (file) onLoad(await file.text());
  };
  return (
    <>
      <Menu
        label="File"
        buttonRef={buttonRef}
        onOpenChange={(isOpen) => {
          if (isOpen) setIsPresetExpandable(canExpandPreset());
        }}
      >
        <MenuItem onSelect={() => fileInput.current?.click()}>Open…</MenuItem>
        <MenuItem onSelect={onSaveAs}>Save as…</MenuItem>
        <MenuItem onSelect={() => onExport?.()} disabled={!onExport}>
          Export diagram…
        </MenuItem>
        <MenuItem onSelect={onExpandPreset} disabled={!isPresetExpandable}>
          Expand preset
        </MenuItem>
        <MenuSeparator />
        <MenuGroup label="New from template">
          {templates.map(({ name, source }) => (
            <MenuItem key={name} onSelect={() => onLoad(source)}>
              {name}
            </MenuItem>
          ))}
        </MenuGroup>
        <MenuSeparator />
        <MenuLink href="/about">About d4</MenuLink>
      </Menu>
      {/* Outside the menu, which unmounts when it closes. */}
      <input
        ref={fileInput}
        type="file"
        accept=".toml"
        hidden
        onChange={(event) => void openFile(event)}
      />
    </>
  );
}
