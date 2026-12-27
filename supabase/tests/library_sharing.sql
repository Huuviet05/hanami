begin;
set local plpgsql.check_asserts=on;
grant usage on schema storage to anon;
grant select on storage.objects to anon;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('share-test','UTF8')));
insert into hanami_private.accounts(id,firebase_uid,email)
 select ('90000000-0000-4000-8000-00000000000'||n)::uuid,'share-'||n,'share-'||n||'@example.invalid' from generate_series(1,2) n;
insert into public.profiles(user_id) select id from hanami_private.accounts where firebase_uid like 'share-%';
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts where firebase_uid like 'share-%';
insert into hanami_private.personal_media(id,owner_id,title,origin,rights,kind,bytes,duration_ms,cues,fingerprint,state,position_ms,bookmark)
 select ('80000000-0000-4000-8000-00000000000'||n)::uuid,'90000000-0000-4000-8000-000000000001', 'File '||n,'Tác giả',
 case when n=2 then 'personal' when n=4 then 'licensed' else 'own' end,'mp3',10,10000,'[]',repeat(n::text,64),'done',8000,'test'
 from generate_series(1,4) n;
insert into storage.objects(bucket_id,name,metadata)
 select 'private-library',id::text||'_0.bin','{"size":10}' from hanami_private.personal_media where owner_id='90000000-0000-4000-8000-000000000001';
set local role anon;
set local request.headers='{"x-hanami-session":"share-1"}';
do $$
declare
 base jsonb:='{"issuer":"share-test","kind":"folder"}'; root text; child text;
 a text:='80000000-0000-4000-8000-000000000001'; private_id text:='80000000-0000-4000-8000-000000000002';
 outside text:='80000000-0000-4000-8000-000000000003';
 verifier text:=repeat('a',64); token jsonb:=jsonb_build_object('verifier',verifier);
 link jsonb:=token||jsonb_build_object('action','share','confirmed',true,'link',gen_random_uuid());
 data jsonb; req jsonb; header jsonb;
begin
 assert not has_table_privilege('anon','hanami_private.media_shares','select');
 root:=public.manage_library(base||'{"action":"create","title":"Luyện nghe"}')->>'id';
 child:=public.manage_library(base||jsonb_build_object('action','create','title','N3','parent',root))->>'id';
 assert child is not null;
 assert public.manage_library(base||jsonb_build_object('action','move','id',root,'parent',child))->>'error'='cycle';
 assert public.manage_library(base||jsonb_build_object('action','remove','id',root))->>'error'='not_empty';
 assert public.manage_library(base||'{"action":"create","title":"Luyện nghe"}')->>'error'='duplicate';
 req:=base||jsonb_build_object('kind','file','action','move','parent',child);
 perform public.manage_library(req||jsonb_build_object('id',a));
 perform public.manage_library(req||jsonb_build_object('id',private_id));
 assert public.manage_library(base||link||jsonb_build_object('id',private_id,'kind','file'))->>'error'='rights';
 assert public.manage_library(base||link||'{"id":"80000000-0000-4000-8000-000000000004","kind":"file"}')->>'error'='rights';
 assert public.manage_library(base||link||jsonb_build_object('id',root))->>'id'=link->>'link';
 perform set_config('request.headers','{"x-hanami-session":"share-2"}',true);
 assert public.manage_library(base||jsonb_build_object('action','rename','id',root,'title','Other')) is null;
 assert public.manage_library(req||jsonb_build_object('id',outside)) is null;
 assert public.manage_library(base||'{"action":"catalog"}')->'links'='[]';
 perform set_config('request.headers','{}',true);
 assert public.read_share('{}') is null;
 data:=public.read_share(token);
 assert jsonb_array_length(data->'files')=1 and jsonb_array_length(data->'folders')=2;
 assert public.read_share(token||jsonb_build_object('id',outside)) is null;
 assert public.read_share(token||jsonb_build_object('id',private_id)) is null;
 data:=public.read_share(token||jsonb_build_object('id',a))->'source';
 assert data->>'id'=a and not data ?|array['owner_id','position_ms','bookmark','fingerprint','permission'];
 header:=jsonb_build_object('x-hanami-share',verifier,'x-hanami-item',a,'x-hanami-version','1');
 perform set_config('request.headers',header::text,true);
 assert (select count(*)=1 from storage.objects where bucket_id='private-library');
 perform set_config('request.headers','{"x-hanami-session":"share-1"}',true);
 perform public.manage_library(req||jsonb_build_object('id',a,'parent',null));
 assert public.read_share(token||jsonb_build_object('id',a)) is null;
 perform public.manage_library(req||jsonb_build_object('id',a));
 assert public.manage_library(base||jsonb_build_object('action','revoke','id',root,'link',link->>'link'))->>'ok'='true';
 assert public.read_share(token) is null;
 assert public.manage_library(base||link||jsonb_build_object('id',a,'kind','file','expires','2020-01-01'))->>'error'='expired';
 assert public.manage_library(base||link||jsonb_build_object('id',a,'kind','file'))->>'id' is not null;
 assert public.read_share(token)->'source'->>'id'=a;
 assert public.read_share(token||jsonb_build_object('id',outside)) is null;
 perform public.manage_library(base||jsonb_build_object('id',a,'kind','file','action','permission','permission','personal','confirmed',true));
 assert public.read_share(token) is null;
 perform set_config('request.headers',header::text,true);
 assert not exists(select from storage.objects where bucket_id='private-library');
end $$;
rollback;
select 'LIBRARY_SHARING PASS';
