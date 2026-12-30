const allowedUnits = ["%", "fr", "ms", "s", "deg"];

const allowedValues = {
  "/^(color|background|.+-color)$/": [
    "/^(color-mix\\(in \\w+, )?var\\(--d4-color-/",
    "currentColor",
    "inherit",
    "none",
    "transparent",
  ],
  "font-family": ["/^var\\(--d4-font-(?!size-)[\\w-]+\\)$/", "inherit"],
  "font-size": ["/^var\\(--d4-font-size-[\\w-]+\\)$/", "inherit"],
  font: ["inherit"],
};

/** @type {import("stylelint").Config} */
export default {
  // The only file skipped entirely: the old stylesheet. Remove this line with issue #41, which deletes the file.
  ignoreFiles: ["src/style.css"],
  // A stylelint-disable comment must name its rule, say why after "--", and still be needed.
  reportUnscopedDisables: true,
  reportDescriptionlessDisables: true,
  reportNeedlessDisables: true,
  rules: {
    "color-no-hex": true,
    "color-named": "never",
    "function-disallowed-list": [
      "rgb",
      "rgba",
      "hsl",
      "hsla",
      "hwb",
      "lab",
      "lch",
      "oklab",
      "oklch",
      "color",
    ],
    "declaration-property-unit-allowed-list": {
      // The first match wins. vmax here reaches past every screen edge, to dim the whole page.
      "/^(box-shadow|clip-path)$/": [...allowedUnits, "vmax"],
      "/./": allowedUnits,
    },
    "declaration-property-value-allowed-list": allowedValues,
    // Media queries can't read variables, so the one breakpoint is written out.
    "media-feature-name-value-allowed-list": {
      "/^(min-|max-)?(width|height|inline-size|block-size)$/": ["768px"],
    },
    // Without this, giving a variable a raw font elsewhere would pass.
    "property-disallowed-list": ["/^--d4-/"],
  },
  overrides: [
    {
      // Where the variables get their values.
      files: ["src/design-system/variables.css"],
      rules: {
        "color-no-hex": null,
        "color-named": null,
        "function-disallowed-list": null,
        "declaration-property-unit-allowed-list": null,
        "property-disallowed-list": null,
      },
    },
    {
      // @font-face names the font it declares and can't read variables. Every other rule applies.
      files: ["src/design-system/font.css"],
      rules: {
        "declaration-property-value-allowed-list": {
          ...allowedValues,
          "font-family": ['"Courier Prime"'],
        },
      },
    },
  ],
};
