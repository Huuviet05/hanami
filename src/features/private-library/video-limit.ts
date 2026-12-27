// https://ai.google.dev/gemini-api/docs/available-regions, excluding paid-only
// regions under https://ai.google.dev/gemini-api/terms. Fail closed on Vercel.
const freeRegions = new Set(
  [
    "AD AE AG AI AL AM AO AQ AR AS AU AW AZ BA BB BD BF BH BI BJ BL BM BN BO BQ BR BS BT BW",
    "BZ CA CC CD CF CG CI CK CL CM CO CR CV CW CX DJ DM DO DZ EC EG EH ER ET FJ FK FM FO GA",
    "GD GE GG GH GI GL GM GN GQ GS GT GU GW GY HM HN HT ID IL IM IN IO IQ JE JM JO JP KE KG",
    "KH KI KM KN KR KW KY KZ LA LB LC LK LR LS LY MA MC MD ME MG MH MK ML MN MP MR MS MU MV",
    "MW MX MY MZ NA NC NE NF NG NI NP NR NU NZ OM PA PE PG PH PK PM PN PR PS PW PY QA RS RW",
    "SA SB SC SD SG SH SL SM SN SO SR SS ST SV SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV",
    "TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE ZA ZM ZW",
  ]
    .join(" ")
    .split(" "),
);
export function supportsFreeVideo(country: string | null, vercel: boolean) {
  if (!country) return !vercel;
  return freeRegions.has(country);
}

// Bound parallel requests per server instance. Google enforces the shared project quota.
const slots = new Map<string, { busy: boolean; until: number; used: number; calls: number }>();
export function reserveVideo(user: string, now = Date.now(), continuing = false) {
  for (const [id, slot] of slots) if (slot.until <= now && !slot.busy) slots.delete(id);
  const slot = slots.get(user) ?? { busy: false, until: now + 600000, used: 0, calls: 0 };
  if (slot.busy || slot.calls >= 15 || (!continuing && slot.used >= 5)) return null;
  slot.busy = true;
  slot.calls++;
  if (!continuing) slot.used++;
  slots.set(user, slot);
  return () => {
    slot.busy = false;
  };
}
