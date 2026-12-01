const js = require("@eslint/js");
const { defineConfig } = require("eslint/config");
const tseslint = require("typescript-eslint");

module.exports = defineConfig(
    {
        ignores: ["build/", "examples/", "tests/fixtures/", "src/ios/support/", "src/android/support/"],
    },
    js.configs.recommended,
    tseslint.configs.recommended,
    {
        // `any` predates linting (mostly the untyped xcode project API); warn until it's typed, don't block CI.
        rules: { "@typescript-eslint/no-explicit-any": "warn" },
    },
    {
        files: ["**/*.js"],
        languageOptions: { sourceType: "commonjs", globals: { module: "writable", require: "readonly" } },
        rules: { "@typescript-eslint/no-require-imports": "off" },
    },
);
