const rows = [
  ["あいうえお", "a i u e o"],
  ["かきくけこ", "ka ki ku ke ko"],
  ["さしすせそ", "sa shi su se so"],
  ["たちつてと", "ta chi tsu te to"],
  ["なにぬねの", "na ni nu ne no"],
  ["はひふへほ", "ha hi fu he ho"],
  ["まみむめも", "ma mi mu me mo"],
  ["や　ゆ　よ", "ya - yu - yo"],
  ["らりるれろ", "ra ri ru re ro"],
  ["わ　　　を", "wa - - - wo"],
  ["ん　　　　", "n - - - -"],
  ["がぎぐげご", "ga gi gu ge go"],
  ["ざじずぜぞ", "za ji zu ze zo"],
  ["だぢづでど", "da ji zu de do"],
  ["ばびぶべぼ", "ba bi bu be bo"],
  ["ぱぴぷぺぽ", "pa pi pu pe po"],
];
export const kana = rows.flatMap(([letters, roman]) =>
  Array.from(letters, (h, i) =>
    h === "　" ? null : { h, k: String.fromCharCode(h.charCodeAt(0) + 96), roman: roman.split(" ")[i] },
  ),
);
