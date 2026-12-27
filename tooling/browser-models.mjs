// Bundle browser runtimes locally. Model weights download on demand, never during build.
import { copyFile, cp, mkdir } from "node:fs/promises";
const target = "public/hanami-runtime/";
await mkdir(target, { recursive: true });
for (const name of ["transformers.min.js", "ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"]) {
  await copyFile("node_modules/@huggingface/transformers/dist/" + name, target + name);
}
await copyFile("node_modules/kuromoji/build/kuromoji.js", target + "kuromoji.js");
await cp("node_modules/kuromoji/dict", target + "dict", { recursive: true });
for (const name of ["NOTICE.md", "LICENSE-2.0.txt"]) await copyFile("node_modules/kuromoji/" + name, target + name);
await copyFile("node_modules/@huggingface/transformers/LICENSE", target + "LICENSE-transformers.txt");
