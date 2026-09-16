module.exports = {
  root: true,
  extends: ["expo"],
  ignorePatterns: ["/dist/*", "/node_modules/*", "metro.config.js", "babel.config.js"],
  rules: {
    // Section 11: never log passwords, codes, tokens, emails, phone numbers
    // or locations. The blanket ban is the safest guard against a future
    // debug `console.log(formData)`; anything genuinely needed goes through
    // src/lib/log.ts, which is exempted below.
    "no-console": "error",
  },
  overrides: [
    {
      files: ["src/lib/log.ts", "**/*.test.ts", "**/*.test.tsx", "src/test/**"],
      rules: {
        "no-console": "off",
      },
    },
  ],
};
