import { pathToFileURL } from "node:url";
import { prepare, checkPacks, inspect } from "./word-sets.mjs";

// First-party seed, run by the database operator. No web session, staff impersonation,
// public write function or grants. Only append drafts. Retain normal CMS undo history.
export function seedSql(pack) {
  const hex = Buffer.from(JSON.stringify(pack)).toString("hex");
  return `do $seed$
declare
 p jsonb := convert_from(decode('${hex}','hex'),'UTF8')::jsonb;
 b hanami_private.import_batches;
 item hanami_private.content_items;
 r jsonb;
 n int := jsonb_array_length(p->'rows');
begin
 if n not between 1 and 500 or n <> (p->>'total_rows')::int then raise exception 'Invalid batch'; end if;
 perform pg_advisory_xact_lock(71609, hashtext('vocabulary'));
 select * into b from hanami_private.import_batches where idempotency_key=p->>'idempotency_key' and actor_id is null;
 if found then
   if b.status <> 'completed' or b.created_count <> n then raise exception 'Batch closed'; end if;
   return;
 end if;
 insert into hanami_private.import_batches(batch_code,idempotency_key,entity_type,source_format,file_name,
   sheet_name,duplicate_strategy,total_rows,mapping_snapshot)
 values ('IMP-'||upper(left(replace(gen_random_uuid()::text,'-',''),10)),p->>'idempotency_key',
   'vocabulary','json',p->>'file_name',p->>'sheet_name','skip',n,p->'mapping_snapshot') returning * into b;
 for r in select * from jsonb_array_elements(p->'rows') loop
   if exists(select 1 from hanami_private.current_lessons l, lateral jsonb_array_elements(l.body->'vocabulary') w
      where w->>'sense_id'=r->>'code' or (w->>'surface'=r->>'primary_text' and w->>'reading'=r->>'reading_text'))
    or exists(select 1 from hanami_private.content_items c where item_type='vocabulary' and
      (c.code=r->>'code' or (c.primary_text=r->>'primary_text' and c.reading_text=r->>'reading_text')))
   then raise exception 'Review conflict %',r->>'code'; end if;
   insert into hanami_private.content_items(item_type,code,secondary_code,level,topic,subtype,primary_text,
     reading_text,meaning_vi,search_text,data,source,rights_status,status,content_hash,last_import_batch_id)
   values('vocabulary',r->>'code',r->>'secondary_code',r->>'level',r->>'topic',r->>'subtype',r->>'primary_text',
     r->>'reading_text',r->>'meaning_vi',r->>'search_text',r->'data',r->>'source','pending_editor_review','draft',
     r->>'content_hash',b.id) returning * into item;
   insert into hanami_private.content_item_revisions(item_id,version,action,snapshot,import_batch_id,reason)
   values(item.id,1,'import_create',hanami_private.content_item_snapshot(item),b.id,'Bộ từ tự biên soạn · '||b.batch_code);
   insert into hanami_private.import_batch_items(batch_id,row_number,sheet_name,item_code,action,target_item_id,resulting_version)
   values(b.id,(r->>'row_number')::int,b.sheet_name,item.code,'created',item.id,1);
 end loop;
 update hanami_private.import_batches set created_count=n,status='completed',completed_at=now(),
   summary=jsonb_build_object('seed',true) where id=b.id;
 insert into hanami_private.content_audit_log(target_type,target_id,action,reason)
 values('import_batch',b.id,'bulk_import',format('Nhập %s bản nháp từ vựng Hanami · %s',n,b.batch_code));
end $seed$;
select b.batch_code,b.status,b.created_count,count(*) as matched from hanami_private.import_batches b
join hanami_private.content_items i on i.last_import_batch_id=b.id
where b.idempotency_key='${pack.idempotency_key}' and b.actor_id is null group by b.id;`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const packs = process.argv.slice(2).map(level => prepare(level));
  checkPacks(packs);
  inspect(packs);
  for (const pack of packs) console.log(seedSql(pack));
}
