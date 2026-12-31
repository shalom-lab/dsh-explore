import { catalog, extras, pages } from "../src/queries.js";
import { writeFile, mkdir, rename } from "node:fs/promises";
const dir = "public/data/";
await mkdir(dir, { recursive: true });
const queue = Object.entries({ ...catalog, ...extras });
async function worker() {
  while (queue.length) {
    const [name, q] = queue.shift();
    for (let n = 0; n < 3; n++) {
      try {
        const result = await pages(q, (p, t) => console.log(name, p, "/", t));
        const path = dir + name + ".json";
        await writeFile(
          path + ".tmp",
          JSON.stringify({
            ...result,
            query: q,
            updated: new Date().toISOString(),
          }),
        );
        await rename(path + ".tmp", path);
        break;
      } catch (e) {
        console.error(q, e.message);
        if (n === 2) process.exitCode = 1;
        else await new Promise((r) => setTimeout(r, 1500));
      }
    }
  }
}
await Promise.all([worker(), worker(), worker()]);
