import {detectDelimiter,parseDelimitedText} from "../../content/import/parsers/csv";
import {MAX_QUESTIONS,type Question} from "../model";
import {FileIssue,maxBytes,parseRows,tableRows,type Row} from "./rows";

function jsonRows(input:unknown):Row[]{
  const data=input!==null&&typeof input==="object"&&"questions" in input?input.questions:input;
  if(!Array.isArray(data))throw new FileIssue("file");
  if(data.length>MAX_QUESTIONS)throw new FileIssue("limit");
  return data.map((q,index)=>{
    const line=index+1;
    if(!q||typeof q!=="object"||Array.isArray(q)||
        Object.keys(q).some(k=>!["kind","prompt","options","answer","explanation"].includes(k)))
      return {line,values:[],invalid:true};
    const {kind,prompt,options=[],answer,explanation}=q;
    if(!Array.isArray(options)||![0,4].includes(options.length) ||
      (Array.isArray(answer)&&!answer.every(v=>typeof v==="string" && /^[a-d]$/i.test(v))))
      return {line,values:[],invalid:true};
    return {line,values:[kind,prompt,...(options.length?options:["","","",""]),
      Array.isArray(answer)?answer.join(","):answer,explanation]};
  });
}
export async function readQuestions(file:Pick<File,"name"|"size"|"arrayBuffer">,existing:Question[]){
  if(!file.size)throw new FileIssue("empty");
  if(file.size>maxBytes)throw new FileIssue("size");
  const format=/\.(xlsx|csv|json)$/i.exec(file.name)?.[1].toLowerCase();
  if(!format)throw new FileIssue("type");
  try{
    const bytes=await file.arrayBuffer();
    if(format==="xlsx"){
      const {readExcel}=await import("./xlsx");
      return parseRows(tableRows(await readExcel(bytes)),existing);
    }
    const text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
    if(format==="json")return parseRows(jsonRows(JSON.parse(text)),existing);
    const {rows}=parseDelimitedText(text,detectDelimiter(text.slice(0,4096),file.name));
    return parseRows(tableRows(rows.map(({row_number,values})=>({line:row_number,values}))),existing);
  }catch(e){
    if(e instanceof FileIssue)throw e;
    throw new FileIssue("file");
  }
}
