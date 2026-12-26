import assert from "node:assert/strict";

const owner = "80000000-0000-4000-8000-000000000001";
const login = (n) => `set request.headers='{"x-hanami-session":"srs-race-${n}"}';`;
const snapshot = `
  select jsonb_build_array(c.id,c.version,c.state,c.due_at,c.schedule,r.event_id,r.result,r.after_state)
  from public.cards c join hanami_private.review_log r on c.id=r.card_id where c.owner_id='${owner}';`;

export function fsrsUpgrade() {
  let original;
  return {
    async beforeMigration(db, file) {
      if (!file.endsWith("_fsrs_presets_and_undo.sql")) return;
      original = await db.sql(`
        insert into hanami_private.accounts(id,firebase_uid,email) values ('${owner}','srs-old','old@example.invalid');
        insert into hanami_private.sessions(token_hash,account_id)
          select sha256(convert_to('srs-race-'||n,'UTF8')),'${owner}' from generate_series(1,2) n;
        insert into public.profiles(user_id) values ('${owner}');
        insert into hanami_private.notes(owner_id,deck_id,surface,reading,gloss,manual_key)
          select owner_id,id,'火','ひ','lửa','old' from hanami_private.decks where owner_id='${owner}';
        insert into public.cards(owner_id,note_id,direction,version,state,due_at,schedule)
          select owner_id,id,'ja',12,'review',now()+interval '2 days','{"reps":12,"state":2,"stability":4.3}'
          from hanami_private.notes where owner_id='${owner}';
        insert into hanami_private.review_log(owner_id,event_id,card_id,version,rating,reviewed_at,local_day,
          was_new,before_state,after_state,library,parameters,result)
          select owner_id,'legacy',id,11,3,now(),current_date,false,'{}',schedule,'legacy','{}',
          jsonb_build_object('due_at',due_at) from public.cards where owner_id='${owner}';
        ${snapshot}
      `);
      assert.ok(original.includes("legacy"));
    },
    async check(db) {
      assert.ok(original);
      assert.equal(await db.sql(snapshot), original);
      const command = JSON.parse(await db.sql(`
        ${login(1)}
        select jsonb_build_object('action','create','name','First','retention',90,'bury_siblings',false,
          'decks',jsonb_build_array(public.deck_library()#>>'{decks,0,id}'),'revision',public.deck_library()->'revision');
      `));
      const pid = await db.sql(`${login(1)} select public.save_review_preset('${JSON.stringify(command)}')->>'id';`);
      const revision = await db.sql(`${login(1)} select public.deck_library()->>'revision';`);
      const outcomes = await Promise.all([91, 92].map((retention, i) => {
        const input = { ...command, revision, action: "edit", id: pid, version: 1, retention };
        return db.sql(`${login(i + 1)} select public.save_review_preset('${JSON.stringify(input)}') ? 'conflict';`);
      }));
      assert.deepEqual(outcomes.sort(), ["f", "t"]);
      assert.equal(await db.sql(snapshot), original);
      assert.equal(await db.sql(`select version from hanami_private.review_presets where owner_id='${owner}';`), "2");
      await db.sql(`delete from public.profiles where user_id='${owner}';
        delete from hanami_private.accounts where id='${owner}';`);
    },
  };
}
