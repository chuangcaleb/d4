// The build renders AboutPage.tsx without its styles, so list those of every component it uses.
import "../design-system/base.css";
import "../design-system/font.css";
import "../design-system/variables.css";
import "../design-system/Button.module.css";
import "../source-editor-theme.css";
import "../TimelineDiagram.module.css";
import "./AboutPage.module.css";

const choices = [...document.querySelectorAll("button[aria-controls]")].map((button) => ({
  button,
  example: document.getElementById(button.getAttribute("aria-controls") ?? ""),
}));

for (const { button } of choices) {
  button.addEventListener("click", () => {
    for (const choice of choices) {
      const isChosen = choice.button === button;
      choice.button.setAttribute("aria-pressed", String(isChosen));
      choice.example?.toggleAttribute("hidden", !isChosen);
    }
  });
}
