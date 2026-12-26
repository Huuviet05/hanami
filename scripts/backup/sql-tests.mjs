import { readFile } from "node:fs/promises";
import { testConcurrentUndo } from "./import-concurrency.mjs";
import { sandbox } from "./sandbox.mjs";

await sandbox(
  async (db) => {
    for (const suite of ["p0a", "p0c", "p0d", "p0e", "cms", "content_import", "backup_operator"]) {
      const sql = await readFile(new URL("../../supabase/tests/" + suite + ".sql", import.meta.url), "utf8");
      const result = await db.sql(sql);
      if (!result.endsWith(" PASS")) throw Error("Thiếu xác nhận của " + suite);
      console.log(result.split("\n").at(-1));
    }
    await testConcurrentUndo(db);
    console.log("CONCURRENT_UNDO PASS");
  },
  { fixture: true },
);
