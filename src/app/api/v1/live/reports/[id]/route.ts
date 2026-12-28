import {session} from "@/features/account/session";
import {historyItem} from "@/features/quiz-studio/repository";
import {workbook} from "@/features/live-quiz/excel";

export async function GET(_request:Request,{params}:RouteContext<"/api/v1/live/reports/[id]">){
  const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
  if(!await session())return new Response(null,{status:401,headers});
  const {id}=await params;
  const data=await historyItem(id);
  if(!data)return new Response(null,{status:404,headers});
  const bytes=await workbook(data.snapshot,data.ended);
  return new Response(bytes,{headers:{...headers,
    "Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition":'attachment; filename="hanami-'+id+'.xlsx"'}});
}
