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
