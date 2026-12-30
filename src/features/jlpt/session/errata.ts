import type { Entry } from "../workbook/slice";

// Overlay only these exact objects. Never substitute an older key on a read failure.
export const errataDirectory: Entry = [48795, 473, "ecc719a6a9f2b712b84c16eeea58f371f917a0d582260713c811db76dd113d7f"];
export const correctedIndex = "0303ea53dcd7bdd34eaa318a651a2b4a8306cb6062f9798a50f8bf7c058e1211";
export const correctedFiles = [
  "2013-07/L.key",
  "2016-07/G.json", "2016-07/G.key",
  "2024-12/G.json", "2024-12/G.key",
];

export const correctedSection = (period: string, subject: string) =>
  correctedFiles.includes(period + "/" + subject + ".key");

export type Edition = 1 | 3 | 4;
export const readingDirectory: Entry = [59161, 190, "d53aae778478232ad0762ecfb2b4dcf02a92c20b48cadb8fd006abc81eab54fb"];
export const revisedDirectory: Entry = [306510465, 123173, "669930c04e9097f3aee55834c110f712fe4175954431861c81487edebcdddb24"];
export const revisedLength = 306633638;
export const readingFiles = ["2020-12/R.json", "2020-12/R.key"];

export function sectionEdition(period: string, subject: string): Edition {
  if (readingFiles.includes(period + "/" + subject + ".key")) return 4;
  return correctedSection(period, subject) ? 3 : 1;
}
