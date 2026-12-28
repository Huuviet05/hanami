import {clean,item,MAX_QUESTIONS,type Question} from "../model";
import {stripVietnameseDiacritics} from "../../content/shared/text";

export const columns = ["kind","prompt","A","B","C","D","answer","explanation"] as const;
export const maxBytes=3*1024*1024;
export type Extension="xlsx"|"csv"|"json";
export type Row={line:number;values:unknown[];invalid?:boolean};
export type ParsedRow={line:number;question:Question}|{line:number;error:keyof typeof messages};
export const messages={
  type:"Chỉ nhận tệp .xlsx, .csv hoặc .json.",
  size:"Tệp không được vượt quá 3 MB.",
  empty:"Không có câu hỏi để nhập.",
  file:"Không đọc được tệp. Hãy kiểm tra định dạng và bảng mã UTF-8.",
  sheet:"Dùng một trang tính duy nhất, theo đúng tệp mẫu.",
  columns:"Kiểm tra tên cột. Mỗi cột trong mẫu chỉ được xuất hiện một lần.",
  row:"Kiểm tra số cột và kiểu dữ liệu trên dòng này.",
  formula:"Hãy chuyển công thức hoặc liên kết thành văn bản thuần.",
  kind:"Dạng câu phải là single, multi hoặc boolean.",
  prompt:"Câu hỏi cần từ 1 đến 200 ký tự.",
  options:"Cần bốn lựa chọn khác nhau, mỗi lựa chọn từ 1 đến 100 ký tự.",
  answer:"Dùng một chữ A–D hoặc hai đến ba chữ khác nhau cho câu chọn nhiều.",
  boolean:"Câu đúng/sai dùng TRUE hoặc FALSE và để trống A–D.",
  explanation:"Lời giải cần từ 1 đến 350 ký tự.",
  duplicate:"Câu hỏi đã có trong quiz hoặc lặp trong tệp.",
  limit:"Mỗi quiz có tối đa 500 câu. Hãy chia nhỏ tệp hoặc bớt câu.",
};
export type Issue=keyof typeof messages;
export class FileIssue extends Error {
  issue:Issue;
  constructor(issue:Issue){super(issue);this.issue=issue;}
}

const fold=(s:string)=>stripVietnameseDiacritics(clean(s)).replace(/[\s_-]+/g,"");
const aliases:Record<string,string>={
  dang:"kind",dangcauhoi:"kind",loai:"kind",type:"kind",cauhoi:"prompt",question:"prompt",
  dapan:"answer",loigiai:"explanation",explain:"explanation",
  chonmot:"single",chonnhieu:"multi",dungsai:"boolean",dunghoacsai:"boolean",
};
function alias(s:string){
  const key=fold(s);
  return Object.hasOwn(aliases,key)?aliases[key]:key;
}

export function tableRows(rows:Row[]){
  const [first,...data]=rows;
  if(!first)throw new FileIssue("empty");
  const keys=first.values.map(s=>alias(String(s)));
  const order=columns.map(c=>keys.indexOf(c.toLowerCase()));
  if(first.invalid || keys.length!==columns.length || order.includes(-1))throw new FileIssue("columns");
  return data.map(row=>({...row,values:order.map(i=>row.values[i]??""),
    invalid:row.invalid || row.values.length!==keys.length}));
}

export function parseRows(rows:Row[],existing:Question[]):ParsedRow[]{
  if(!rows.length)throw new FileIssue("empty");
  if(rows.length+existing.length>MAX_QUESTIONS)throw new FileIssue("limit");
  const seen=new Set(existing.map(q=>clean(q.prompt)));
  return rows.map(({line,values,invalid})=>{
    if(invalid || values.length!==8 || values.some(v=>!["string","number","boolean"].includes(typeof v)))
      return {line,error:"row"};
    const cells=values.map(v=>String(v).trim());
    if(cells.some(v=>v.startsWith("=")))return {line,error:"formula"};
    const [raw,prompt,a,b,c,d,answer,explanation]=cells;
    const kind=alias(raw);
    if(kind!=="single" && kind!=="multi" && kind!=="boolean")return {line,error:"kind"};
    if(!prompt || prompt.length>200)return {line,error:"prompt"};
    if(!explanation || explanation.length>350)return {line,error:"explanation"};
    let correct:number;
    let options=[a,b,c,d];
    if(kind==="boolean"){
      const value=fold(answer);
      if(options.some(Boolean)||!["true","false","dung","sai"].includes(value))return {line,error:"boolean"};
      correct=value==="true"||value==="dung"?0:1;
      options=["Đúng","Sai"];
    }else{
      if(options.some(v=>!v||v.length>100)||new Set(options.map(clean)).size!==4)return {line,error:"options"};
      const letters=answer.toUpperCase().split(/[\s,;|]+/);
      if(letters.some(v=>!/^[A-D]$/.test(v))||new Set(letters).size!==letters.length ||
        (kind==="single"?letters.length!==1:letters.length<2||letters.length>3))return {line,error:"answer"};
      const indices=letters.map(v=>v.charCodeAt(0)-65);
      correct=kind==="single"?indices[0]:indices.reduce((mask,i)=>mask|(1<<i),0);
    }
    const parsed=item.safeParse({kind,prompt,options,correct,explanation});
    if(!parsed.success)return {line,error:"row"};
    if(seen.has(clean(prompt)))return {line,error:"duplicate"};
    seen.add(clean(prompt));
    return {line,question:parsed.data};
  });
}
