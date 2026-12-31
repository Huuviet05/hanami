import { createContext, useContext, useEffect, useState } from "react";
import { rubyParts } from "../../private-library/transcript";
import { contextualTokens } from "../../private-library/reading-hints";
import { excerpt, type Lookup } from "./lexicon";
import s from "./reader.module.css";

type Token = [string,string,string];
export type Selection = Lookup & { sentence: string };
export type Reader = {
  ruby: boolean; lookup: boolean;
  pick: (selection: Selection) => void;
  parse?: (text:string, receive:(tokens:Token[])=>void) => () => void;
};
export const ReadingTools = createContext<Reader | null>(null);

// Share one local IPADIC instance across passages and answers. A fragment
// that unmounts while the dictionary is loading must never update its successor.
export function parser(onReady: () => void, onError: () => void) {
  const pending = new Map<number,(words:Token[])=>void>();
  let next = 0;
  const worker = new Worker("/hanami-reading.js?mode=review");
  const timeout = window.setTimeout(fail,45000);
  function close() {
    clearTimeout(timeout);
    worker.terminate();
    pending.clear();
  }
  function fail() { close(); onError(); }
  worker.onerror = fail;
  worker.onmessage = ({data}) => {
    if (!Array.isArray(data.words)) return fail();
    clearTimeout(timeout);
    onReady();
    pending.get(data.id)?.(data.words);
    pending.delete(data.id);
  };
  const parse: NonNullable<Reader["parse"]> = (text,receive) => {
    const id = ++next;
    pending.set(id,receive);
    worker.postMessage({op:"review",id,text});
    return () => { pending.delete(id); };
  };
  parse("日本語",()=>{});
  return {parse,close};
}

const kana = (s:string) => s.replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々]/u;

export function InlineJapanese({ text, sentence = text, reading }: { text:string; sentence?:string; reading?:string }) {
  const tools = useContext(ReadingTools);
  const parse = tools?.parse;
  const [state,set] = useState<{ text:string; tokens:Token[] }>();
  useEffect(() => {
    if (parse && !reading && japanese.test(text))
      return parse(text,tokens => set({text,tokens}));
  }, [parse,text,reading]);
  if (!tools) return text;
  const tokens: Token[] = reading ? [[text,reading,""]] : state?.text === text ? state.tokens : [];
  if (!tokens.length || tokens.map(t => t[0]).join("") !== text) return text;
  const grouped = contextualTokens(text,tokens.map(([w,r]) => [w,r]),[]);
  let position = 0;
  return <span className={tools.ruby ? s.ruby : undefined}>{grouped.map(([word,pronunciation],i) => {
    const token = tokens[position];
    let chars = 0;
    while (position < tokens.length && chars < word.length) chars += tokens[position++][0].length;
    const lemma = token?.[0] === word && token[2] !== "*" ? token[2] : "";
    const body = !tools.ruby || !pronunciation ? word :
      rubyParts(word,[[word,pronunciation]]).map(([base,rt],j) =>
        rt ? <ruby key={j}>{base}<rt>{rt}</rt></ruby> : base);
    return tools.lookup && japanese.test(word) && word.length <= 60 ?
      <button type="button" key={i} lang="ja" className={s.word}
        onClick={() => tools.pick({surface:word,reading:kana(pronunciation) || undefined,
          lemma:lemma || undefined, sentence:excerpt(sentence,word)})}>{body}</button> :
      <span key={i}>{body}</span>;
  })}</span>;
}
