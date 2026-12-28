import ExcelJS from "exceljs";
import {answerLetters} from "./insights";
import {report,type RecordGame} from "./report";

const seconds=(ms?:number|null)=>ms==null?null:ms/1000;
function sheet(book:ExcelJS.Workbook,name:string,headers:string[],widths:number[],percent:number[]=[]){
  const page=book.addWorksheet(name,{views:[{state:"frozen",ySplit:1,xSplit:1}]});
  page.columns=widths.map(width=>({width}));
  const first=page.addRow(headers);
  first.height=32;
  page.autoFilter={from:{row:1,column:1},to:{row:1,column:headers.length}};
  for(const i of percent)page.getColumn(i).numFmt="0.0%";
  first.eachCell(c=>{
    c.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF243660"}};
    c.font={bold:true,color:{argb:"FFFFFFFF"}};
    c.alignment={vertical:"middle",wrapText:true};
  });
  return (cells:(string|number|null)[])=>{
    // Untrusted text is always a literal shared string, never a formula or hyperlink.
    const row=page.addRow(cells.map(v=>typeof v==="string"?v.replace(/\p{Cc}/gu," "):v));
    row.alignment={vertical:"middle",wrapText:true};
    if(row.number%2===0)row.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFF0F4FA"}};
  };
}

export async function workbook(game:RecordGame,ended:string){
  const book=new ExcelJS.Workbook();
  const data=report(game);
  const n=data.items.length;
  const total=n*data.size;
  const meta=sheet(book,"Tổng quan",["Hanami","Kết quả"],[36,70]);
  meta(["Quiz",data.title]);
  meta(["Kết thúc (UTC+7)",new Date(ended).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})]);
  meta(["Số người",data.size]);meta(["Số câu",n]);
  meta(["Tổng số lượt trả lời",data.answered]);meta(["Đúng",data.right]);
  meta(["Sai",data.answered-data.right]);meta(["Bỏ trống",total-data.answered]);
  meta(["Thời gian trả lời","Tính từ lúc mở câu đến khi máy chủ nhận đáp án, trừ thời gian tạm dừng."]);
  meta(["Thời gian xem","Ước tính khi trang hiện và có mạng. Ô trống là chưa đo được."]);
  meta(["Nhiều đáp án","Mỗi phương án được tính riêng, tổng tỷ lệ có thể vượt 100%."]);
  for(const row of data.teams)meta([row.team===1?"Sakura":"Fuji",row.average]);
  const people=sheet(book,"Người chơi",["Hạng","Biệt danh","Đội","Đúng","Sai","Bỏ trống","Tỷ lệ đúng","Hoàn thành","Thưởng tốc độ","Điểm thi đua","TB trả lời (s)","TB xem (s)"],
    [10,28,15,10,10,13,14,15,15,15,17,15],[7,8]);
  const questions=sheet(book,"Câu hỏi",["Câu","Nội dung","Đáp án","Đúng","Sai","Bỏ trống","Tỷ lệ đúng","Hoàn thành","TB trả lời (s)","TB xem (s)","Lời giải","Cách đọc"],
    [10,48,13,10,10,13,14,15,17,15,64,24],[7,8]);
  const choices=sheet(book,"Phương án",["Câu","Mã","Phương án","Đáp án đúng","Lượt chọn","Tỷ lệ trên cả phòng"],
    [10,9,45,17,13,20],[6]);
  const details=sheet(book,"Chi tiết",["Biệt danh","Câu","Đã chọn","Đáp án","Kết quả","Trả lời (s)","Xem (s)","Thưởng tốc độ"],
    [28,10,14,14,15,15,14,18]);
  data.items.forEach((c,i)=>{
    questions([i+1,c.question.prompts.join(" · "),answerLetters(c,c.correct),c.right,data.size-c.skipped-c.right,c.skipped,
      c.right/data.size,1-c.skipped/data.size,seconds(c.average),seconds(c.active),c.explanation??"",c.reading]);
    c.question.options.forEach((opt,j)=>choices([i+1,String.fromCharCode(65+j),opt,
      answerLetters(c,c.correct).includes(String.fromCharCode(65+j))?"Đúng":"",c.distribution[j],c.distribution[j]/data.size]));
  });
  const sorted=[...data.details].sort((a,b)=>b.points-a.points);
  for(const p of sorted){
    people([sorted.findIndex(row=>row.points===p.points)+1,p.name,p.team===1?"Sakura":p.team===2?"Fuji":"",
      p.right,p.answered-p.right,n-p.answered,p.right/n,p.answered/n,p.bonus,p.points,seconds(p.average),seconds(p.active)]);
    data.items.forEach((c,i)=>{
      const mark=p.marks[i];
      details([p.name,i+1,answerLetters(c,mark?.choice),answerLetters(c,c.correct),
        !mark?"Bỏ trống":mark.choice===c.correct?"Đúng":"Sai",seconds(mark?.elapsed),seconds(mark?.activeMs),mark?.bonus??0]);
    });
  }
  return new Uint8Array(await book.xlsx.writeBuffer());
}
