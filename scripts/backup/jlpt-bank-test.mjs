import { readFile } from "node:fs/promises";

async function seed(name) {
  return JSON.parse(await readFile(new URL("../../seed/" + name + ".json", import.meta.url), "utf8"));
}

// Materialize the original editorial corpus only in the disposable SQL sandbox.
export async function testJlptBank(db) {
  const extra = await seed("n3/practice/n3-v1");
  const lessons = [];
  for (const level of ["N3", "N5"]) {
    for (let i = 1; i <= 10; i++) {
      const code = "LES-" + level + "-" + String(i).padStart(3, "0");
      const lesson = await seed((level === "N3" ? "n3/" : "") + code);
      lesson.rights_status = "approved";
      lesson.quiz.questions.push(...(extra.find((entry) => entry.code === code)?.questions ?? []));
      for (const q of lesson.quiz.questions) q.level ??= level;
      lessons.push(lesson);
    }
  }
  const test = await readFile(new URL("../../supabase/tests/jlpt_bank.sql", import.meta.url), "utf8");
  const result = await db.sql(test.replace("/*fixture*/", () => Buffer.from(JSON.stringify(lessons)).toString("hex")));
  if (!result.endsWith("JLPT_BANK PASS")) throw Error("JLPT SQL test incomplete");
}
