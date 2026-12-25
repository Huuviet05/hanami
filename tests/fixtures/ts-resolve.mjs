import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";

// Node 24 strip-types test helper: resolves extensionless relative imports inside src/ to .ts or /index.ts.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:") &&
      !/\.[a-z0-9]+$/i.test(specifier)
    ) {
      const parentDir = fileURLToPath(new URL(".", context.parentURL));
      const tsCandidate = join(parentDir, `${specifier}.ts`);
      if (existsSync(tsCandidate)) {
        return { url: pathToFileURL(tsCandidate).href, shortCircuit: true };
      }
      const dirCandidate = join(parentDir, specifier);
      if (existsSync(dirCandidate) && statSync(dirCandidate).isDirectory()) {
        const indexTs = join(dirCandidate, "index.ts");
        if (existsSync(indexTs)) {
          return { url: pathToFileURL(indexTs).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});
