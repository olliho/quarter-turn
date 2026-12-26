// node tests/web/run.mjs
import { readFile } from "node:fs/promises";
import { tests } from "./tests.js";
import "./view-tests.js";
import "./lesson-tests.js";
import "./guide-tests.js";

const load = async (name) =>
  JSON.parse(await readFile(new URL(`../fixtures/${name}`, import.meta.url), "utf8"));
let failed = 0;
for (const { name, run } of tests) {
  try {
    await run(load);
    console.log(`ok      ${name}`);
  } catch (error) {
    failed++;
    console.log(`FAILED  ${name}\n        ${error.message}`);
  }
}
console.log(`\n${tests.length - failed} of ${tests.length} passed`);
process.exitCode = failed ? 1 : 0;
