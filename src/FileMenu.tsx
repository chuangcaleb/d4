import { useRef, type ChangeEvent } from "react";
import { Menu, MenuGroup, MenuItem, MenuLink, MenuSeparator } from "./design-system/Menu";
import { templates } from "./templates";

interface FileMenuProps {
  /** Receives the source of an opened file or a chosen Template. */
  onLoad: (source: string) => void;
  onSaveAs: () => void;
}

export function FileMenu({ onLoad, onSaveAs }: FileMenuProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const openFile = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    target.value = "";
    if (file) onLoad(await file.text());
  };
  return (
    <>
      <Menu label="File">
        <MenuItem onSelect={() => fileInput.current?.click()}>Open…</MenuItem>
        <MenuItem onSelect={onSaveAs}>Save as…</MenuItem>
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
        accept=".yaml,.yml"
        hidden
        onChange={(event) => void openFile(event)}
      />
    </>
  );
}
