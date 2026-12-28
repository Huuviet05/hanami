// Keep dakuten and handakuten. Removing all combining marks also merges は, ば and ぱ.
export function searchKey(value:string) {
  return value.normalize("NFKC").toLowerCase().replaceAll("đ","d")
    .normalize("NFD").replace(/[\u0300-\u036f]/g,"").normalize("NFC").trim();
}

export function matchesQuiz(title:string,query:string) {
  const key=searchKey(title);
  return searchKey(query).split(/\s+/).every(part=>key.includes(part));
}

export function publicPins(raw:string|null): string[] {
  try {
    const parsed:unknown=JSON.parse(raw??"[]");
    if(!Array.isArray(parsed))return [];
    return Array.from(new Set(parsed.filter((v):v is string=>typeof v==="string" &&
      /^(?:N[1-5]-\d{1,3}|quiz:[a-f0-9-]{36})$/i.test(v)))).slice(0,200);
  } catch {return [];}
}
