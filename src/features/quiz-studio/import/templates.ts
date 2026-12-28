import {columns,type Extension} from "./rows";

const examples=[
  ["single","駅","Nhà ga","Bệnh viện","Sân bay","Công viên","A","駅 (えき) nghĩa là nhà ga."],
  ["multi","果物を選んでください。","Táo","Cà rốt","Cam","Hành tây","A,C","Táo và cam là trái cây."],
  ["boolean","一週間は七日です。","","","","","TRUE","Một tuần có bảy ngày."],
];
export async function template(format:Extension){
  const rows=[columns,...examples];
  if(format==="xlsx"){
    const {workbook}=await import("./xlsx");
    return workbook(rows);
  }
  if(format==="csv")return new Blob(["\ufeff",rows.map(row=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(",")).join("\r\n")],
    {type:"text/csv;charset=utf-8"});
  const data=examples.map(([kind,prompt,a,b,c,d,answer,explanation])=>({
    kind,prompt,...(kind==="boolean"?{}:{options:[a,b,c,d]}),answer:kind==="multi"?answer.split(","):answer,explanation
  }));
  return new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
}
