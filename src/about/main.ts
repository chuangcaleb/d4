import "virtual:about-page-styles";

const choices = [...document.querySelectorAll("button[aria-controls]")].map((button) => ({
  button,
  example: document.getElementById(button.getAttribute("aria-controls") ?? ""),
}));

for (const { button } of choices) {
  button.addEventListener("click", () => {
    for (const choice of choices) {
      const isChosen = choice.button === button;
      choice.button.setAttribute("aria-current", String(isChosen));
      choice.example?.toggleAttribute("hidden", !isChosen);
    }
  });
}
