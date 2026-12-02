// Emits the CommonJS build `require` resolves to, next to the ESM build in dist/.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = "dist/cjs";

execFileSync("tsc", ["-p", "tsconfig.cjs.json"], { stdio: "inherit" });
writeFileSync(
  join(OUT, "package.json"),
  `${JSON.stringify({ type: "commonjs" })}\n`,
);
