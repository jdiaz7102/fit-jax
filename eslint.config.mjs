import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [
  ...next,
  ...ts,
  { ignores: ["docs/**", "out/**", ".next/**", "node_modules/**", "scripts/**", "public/sw.js", "next-env.d.ts"] },
];
export default config;
