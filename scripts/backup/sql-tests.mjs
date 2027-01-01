import { readFile } from "node:fs/promises";
import { testJlptBank } from "./jlpt-bank-test.mjs";
import { testConcurrentUndo } from "./import-concurrency.mjs";
import { fsrsUpgrade } from "./fsrs-upgrade.mjs";
import { sandbox } from "./sandbox.mjs";

const upgrade = fsrsUpgrade();
await sandbox(
  async (db) => {
    await upgrade.check(db);
    console.log("FSRS_UPGRADE_AND_CONCURRENT_EDIT PASS");
    for (const suite of ["p0a", "p0c", "p0d", "p0e", "fsrs", "deck_tools", "deck_tree", "purge_cards", "cms", "content_import", "word_sets", "course_progress", "grammar_progress", "subtitle_clips", "library", "library_sharing", "live_rooms", "live_rounds", "quiz_studio", "quiz_assignments", "quiz_bulk", "quiz_journal", "live_classroom", "quiz_wardrobe", "quiz_rewards", "n3_cloud", "n3_exam", "n3_exam_supplement", "n3_errata", "n3_reading", "n3_review", "n3_coach", "n3_planner", "n3_timed", "backup_operator"]) {
      const sql = await readFile(new URL("../../supabase/tests/" + suite + ".sql", import.meta.url), "utf8");
      const result = await db.sql(sql);
      if (!result.endsWith(" PASS")) throw Error("Thiếu xác nhận của " + suite);
      console.log(result.split("\n").at(-1));
    }
    await testJlptBank(db);
    console.log("JLPT_BANK PASS");
    await testConcurrentUndo(db);
    console.log("CONCURRENT_UNDO PASS");
  },
  { fixture: true, beforeMigration: upgrade.beforeMigration },
);
