-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.com');

create function pg_temp.sign_in(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- User A saves a topic, a committed goal and its entry in one batch.
select pg_temp.sign_in('11111111-1111-1111-1111-111111111111');
select lives_ok($$
  select public.apply_changes('{
    "upsert": {
      "goals":   [{"id": "g1", "date": "2026-12-12", "topic_id": "t1", "position": 0, "done": true, "entry_id": "e1"}],
      "entries": [{"id": "e1", "topic_id": "t1", "date": "2026-12-12", "message": "Two Sum", "created_at": "2026-12-12T15:00:00Z"}],
      "topics":  [{"id": "t1", "name": "LeetCode", "color": "moss", "archived": false, "created_at": "2026-12-12T14:00:00Z"}]
    }
  }')
$$, 'a batch is applied whatever order its rows arrive in');

select is(jsonb_array_length(public.load_state() -> 'topics'), 1, 'A loads their topic');
select is(public.load_state() #>> '{goals,0,entry_id}', 'e1', 'A loads the goal linked to its entry');

select throws_ok($$
  select public.apply_changes('{
    "upsert": {
      "topics": [{"id": "t2", "name": "Reading", "color": "plum", "archived": false, "created_at": "2026-12-12T16:00:00Z"}],
      "goals":  [{"id": "g2", "date": "2026-12-12", "topic_id": "missing", "position": 1, "done": false}]
    }
  }')
$$, '23503', null, 'a batch with a bad row is rejected');
select is((select count(*) from public.topics where id = 't2'), 0::bigint, '...and none of it is kept');

select throws_ok($$
  select public.apply_changes('{
    "upsert": {"topics": [{"id": "t3", "name": "leetcode", "color": "plum", "created_at": "2026-12-12T16:00:00Z"}]}
  }')
$$, '23505', null, 'topic names are unique per user, ignoring case');

select lives_ok($$
  select public.apply_changes('{"delete": {"entries": ["e1"]}}')
$$, 'deleting an entry is allowed');
select is((select entry_id from public.goals where id = 'g1'), null, '...and unlinks it from its goal');

-- User B sees none of A's rows and can't change them.
select pg_temp.sign_in('22222222-2222-2222-2222-222222222222');
select is(public.load_state(), '{"topics": [], "entries": [], "goals": []}'::jsonb, 'B loads nothing of A''s');
select is((select count(*) from public.topics), 0::bigint, 'B cannot select A''s topics directly');

select public.apply_changes('{"delete": {"goals": ["g1"], "topics": ["t1"]}}');
update public.topics set name = 'hacked';
select lives_ok($$
  select public.apply_changes('{
    "upsert": {"topics": [{"id": "t1", "name": "LeetCode", "color": "rose", "created_at": "2026-12-12T14:00:00Z"}]}
  }')
$$, 'B can use the same id as A');

select throws_ok($$
  insert into public.topics (user_id, id, name, color)
  values ('11111111-1111-1111-1111-111111111111', 'x', 'Planted', 'slate')
$$, '42501', null, 'B cannot write rows owned by A');

reset role;
select results_eq(
  $$ select user_id::text, name, color from public.topics order by user_id $$,
  $$ values ('11111111-1111-1111-1111-111111111111', 'LeetCode', 'moss'),
            ('22222222-2222-2222-2222-222222222222', 'LeetCode', 'rose') $$,
  'A''s rows are untouched by B''s deletes and updates'
);

-- Signed out.
set local role anon;
select throws_ok($$ select public.load_state() $$, '42501', null, 'anonymous users cannot load data');

select * from finish();
rollback;
