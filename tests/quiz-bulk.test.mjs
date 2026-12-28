import test from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import {readQuestions} from "../src/features/quiz-studio/import/read.ts";
import {template} from "../src/features/quiz-studio/import/templates.ts";
import {columns,maxBytes} from "../src/features/quiz-studio/import/rows.ts";
import {attempt,quiz,questionView} from "../src/features/quiz-studio/model.ts";
import {creation,request} from "../src/features/assignments/model.ts";

const load=(content,ext="json",list=[])=>readQuestions(new File([content],"quiz."+ext),list);
const src={kind:"single",prompt:"駅",options:["Ga","Bến","Xe","Ô tô"],answer:"A",explanation:"Đây là nhà ga."};
const line=JSON.stringify([src]);
const row=async patch=>(await load(JSON.stringify([{...src,...patch}])))[0];
const fixture=Array.from({length:500},(_,i)=>({...src,prompt:"問題"+(i+1)}));

test("Studio import · all three download templates round-trip identically",async()=>{
  for(const ext of ["csv","xlsx","json"]){
    const rows=await load(await template(ext),ext);
    assert.deepEqual(rows.map(r=>r.question.correct),[0,5,0]);
    assert.deepEqual(rows.map(r=>r.question.kind),["single","multi","boolean"]);
    assert.equal(rows[0].question.prompt,"駅");
    assert.equal(rows[1].question.options[2],"Cam");
    assert.equal(rows[2].question.explanation,"Một tuần có bảy ngày.");
  }
});
test("CSV · quoted newlines, BOM, aliases, duplicate headers, Unicode duplicates, bad rows",async()=>{
  const csv='\ufeffDạng;Câu hỏi;A;B;C;D;Đáp án;Lời giải\r\nChọn một;"Ａ, ""駅""";1;2;3;4;B;"Một\nHai"\r\nsingle;"a, ""駅""";1;2;3;4;a;Sai\r\nsingle;X;A;B;C;D;A;E;F';
  const list=await load(csv,"csv");
  assert.equal(list[0].question.prompt,'Ａ, "駅"');
  assert.equal(list[0].question.explanation,"Một\nHai");
  assert.equal(list[1].line,4);
  assert.equal(list[1].error,"duplicate");
  assert.equal(list[2].error,"row");
  await assert.rejects(load(csv.replace(";D;",";A;"),"csv"),{issue:"columns"});
  await assert.rejects(load(csv+';\n"broken',"csv"),{issue:"file"});
});
test("Studio import · wrong keys, incompatible types, duplicate choices, invalid file and encoding",async()=>{
  for(const [patch,error] of [
    [{prompt:"駅\u0000"},"row"],[{explanation:"\ud800"},"row"],
    [{kind:"multi",answer:"B,B"},"answer"],[{kind:"multi",answer:"A"},"answer"],
    [{kind:"multi",answer:["A","B","C","D"]},"answer"],[{answer:"E"},"answer"],
    [{explanation:" "},"explanation"],[{kind:"test"},"kind"],[{prompt:"あ".repeat(201)},"prompt"],
    [{explanation:"=A4"},"formula"],[{options:["Ga"," ga ","Tàu","Xe"]},"options"],
    [{kind:"boolean",answer:true},"boolean"],[{prompt:{}},"row"],[{extra:3},"row"],
  ])assert.equal((await row(patch)).error,error);
  assert.equal((await row({kind:"boolean",answer:false,options:[]})).question.correct,1);
  assert.equal((await row({kind:"multi",answer:["D","B","C"]})).question.correct,14);
  for(const [text,ext,issue] of [["","csv","empty"],["[]","json","empty"],["{","json","file"],[new Uint8Array([255]),"csv","file"],["x","xls","type"],["x","xlsx","file"],[new Uint8Array(maxBytes+1),"xlsx","size"]])
    await assert.rejects(load(text,ext),{issue});
});
test("XLSX · reject formulas including cached values and ambiguous worksheets",async()=>{
  const wb=new ExcelJS.Workbook();
  const ws=wb.addWorksheet("Quiz");
  ws.addRow([...columns]);
  ws.addRow(["single","駅","Ga","Bến","Xe","Ô tô","A",{formula:"1+1",result:2}]);
  const list=await load(await wb.xlsx.writeBuffer(),"xlsx");
  assert.equal(list[0].error,"formula");
  wb.addWorksheet("another");
  await assert.rejects(load(await wb.xlsx.writeBuffer(),"xlsx"),{issue:"sheet"});
});
test("Studio import · 500 rows from Excel and CSV retain the original order",async()=>{
  const book=new ExcelJS.Workbook();
  const sheet=book.addWorksheet("Quiz");
  const rows=[columns,...fixture.map(q=>[q.kind,q.prompt,...q.options,q.answer,q.explanation])];
  for(const cells of rows)sheet.addRow([...cells]);
  const csv=rows.map(cells=>cells.join(",")).join("\n");
  const excel=await load(await book.xlsx.writeBuffer(),"xlsx");
  assert.equal(excel.length,500);
  assert.deepEqual(excel.map(r=>r.question.prompt),fixture.map(q=>q.prompt));
  assert.deepEqual(excel,await load(csv,"csv"));
});

test("Studio · 500 questions, immutable append, no overflow or key leakage, last turn",async()=>{
  const existing=(await load(line))[0].question;
  const prev=structuredClone(existing);
  assert.equal((await load(line,"json",[existing]))[0].error,"duplicate");
  const full=JSON.stringify({questions:fixture});
  const rows=await load(full);
  const data={title:"題",level:"N3",rights:true,questions:rows.map(r=>r.question)};
  assert.equal(quiz.safeParse(data).success,true);
  assert.equal(quiz.safeParse({...data,questions:[...data.questions,existing]}).success,false);
  await assert.rejects(load(full,"json",[existing]),{issue:"limit"});
  assert.deepEqual(existing,prev);
  const check={id:"52000000-0000-4000-8000-000000000001",draft:true,index:499,revision:1,choice:0};
  assert.equal(attempt.safeParse(check).success,true);
  assert.equal(attempt.safeParse({...check,index:500}).success,false);
  assert.deepEqual(Object.keys(questionView(rows[499].question)),["prompt","options","kind"]);
  assert.ok(creation.safeParse({source:"draft:"+check.id,count:500,hours:24}).success);
  assert.ok(request.safeParse({op:"answer",turn:499,choice:0}).success);
});
