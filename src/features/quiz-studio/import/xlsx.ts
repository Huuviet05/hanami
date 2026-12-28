import ExcelJS from "exceljs";
import {inspectXlsxZipSafety} from "../../content/import/parsers/excel";
import {MAX_QUESTIONS} from "../model";
import {columns,FileIssue,type Row} from "./rows";

export async function readExcel(buffer:ArrayBuffer):Promise<Row[]>{
  const {entries,totalUncompressed}=inspectXlsxZipSafety(new Uint8Array(buffer));
  if(totalUncompressed>12*1024*1024||entries.some(name=>/externalLinks|\.bin$/i.test(name)))
    throw new FileIssue("file");
  const book=new ExcelJS.Workbook();
  await book.xlsx.load(buffer);
  if(book.worksheets.length!==1)throw new FileIssue("sheet");
  const sheet=book.worksheets[0];
  const rows:Row[]=[];
  sheet.eachRow((row,line)=>{
    if(rows.length>MAX_QUESTIONS)throw new FileIssue("limit");
    const values:unknown[]=Array(columns.length).fill("");
    let invalid=false;
    row.eachCell((cell,i)=>{
      const v=cell.value;
      if(v===null||v===undefined||v==="")return;
      if(i>columns.length){invalid=true;return;}
      if(typeof v==="object"){
        if("richText" in v)values[i-1]=v.richText.map(p=>p.text).join("");
        else if("formula" in v||"sharedFormula" in v||"hyperlink" in v)values[i-1]="=";
        else invalid=true;
      }else values[i-1]=v;
    });
    if(invalid || values.some(v=>String(v).trim()))rows.push({line,values,invalid});
  });
  return rows;
}

export async function workbook(rows:ReadonlyArray<readonly string[]>){
  const book=new ExcelJS.Workbook();
  const sheet=book.addWorksheet("Quiz",{views:[{state:"frozen",ySplit:1}]});
  sheet.columns=[16,38,22,22,22,22,18,48].map(width=>({width}));
  for(const [i,values] of rows.entries()){
    const row=sheet.addRow([...values]);
    row.height=i?42:30;
    row.eachCell(cell=>{
      cell.alignment={wrapText:true,vertical:"middle",indent:1};
      cell.font={name:"Calibri",size:12,bold:i===0,color:{argb:i?"FF202840":"FFFFFFFF"}};
      cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:!i?"FFA42747":i%2?"FFFFF3F5":"FFF5F6FA"}};
    });
  }
  sheet.autoFilter="A1:H1";
  for(let row=2;row<=MAX_QUESTIONS+1;row++){
    sheet.getCell("A"+row).dataValidation={type:"list",formulae:['"single,multi,boolean"'],showErrorMessage:true};
  }
  const data=await book.xlsx.writeBuffer();
  return new Blob([data],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
