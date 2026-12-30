import js from "@eslint/js";
import remotion from "@remotion/eslint-plugin";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

// A frame must look the same whenever and wherever it is rendered, so anything that depends on
// real time, or on frames rendered earlier, is an error.
const clocks = "Frames must not depend on real time. Use useClock() or useMotion().";
const determinism = {
  "no-restricted-globals": [
    "error",
    ...["setTimeout", "setInterval", "requestAnimationFrame", "performance"].map((name) => ({
      name,
      message: clocks,
    })),
  ],
  "no-restricted-properties": [
    "error",
    { object: "Math", property: "random", message: "Frames would flicker. Use createRandom(seed)." },
    { object: "Date", property: "now", message: clocks },
  ],
  "no-restricted-syntax": [
    "error",
    { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: clocks },
    {
      selector: "JSXAttribute[name.name='style'] Property[key.name=/^(transition|animation)/]",
      message: "CSS transitions and animations do not render. Use useMotion().",
    },
  ],
  "no-restricted-imports": [
    "error",
    {
      paths: [
        { name: "gsap", message: "The engine core does not depend on GSAP. See docs/decisions.md." },
        { name: "@react-three/fiber", importNames: ["useFrame"], message: clocks },
      ],
    },
  ],
};

export default tseslint.config(
  { ignores: ["node_modules/", "out/", ".cache/"] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  // Scripts that run in Node: the skill's, and helpers inside a project.
  { files: ["skills/**/*.mjs", "projects/**/*.mjs"], languageOptions: { globals: { process: "readonly", console: "readonly", Buffer: "readonly", URL: "readonly" } } },
  {
    files: ["packages/engine/**/*.{ts,tsx}", "projects/**/*.{ts,tsx}", "packs/**/*.{ts,tsx}", "packages/cli/pack/**/*.{ts,tsx}", "cast/**/*.{ts,tsx}", "skills/**/*.{ts,tsx}"],
    ignores: ["**/tests/**"],
    plugins: { "@remotion": remotion, "react-hooks": reactHooks },
    rules: {
      ...remotion.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      ...determinism,
      // Flags any property named "transition", such as a style's. The JSX rule above is precise.
      "@remotion/non-pure-animation": "off",
    },
  },
);
