-- PS7: up to four emergency contacts per app user, in priority order,
-- replaced as a whole through set_emergency_contacts.
begin;
select plan(11);

select tests.create_app_user('alice@example.com', 'Alice') as alice_id \gset
select tests.create_app_user('bob@example.com', 'Bob') as bob_id \gset

select tests.login_as(:'alice_id'::uuid);

select lives_ok(
  $$select public.set_emergency_contacts('[
    {"name": "Priya", "relationship": "sister", "phone_e164": "+919812345678"},
    {"name": "Ravi", "relationship": "brother", "phone_e164": "+919800000000"},
    {"name": "Asha", "relationship": "friend", "phone_e164": "+919811111111"},
    {"name": "Dev", "relationship": "neighbour", "phone_e164": "+919822222222"}
  ]'::jsonb)$$,
  'an app user can save four contacts'
);

select results_eq(
  $$select priority::int, name from public.emergency_contacts where user_id = auth.uid() order by priority$$,
  $$values (1, 'Priya'), (2, 'Ravi'), (3, 'Asha'), (4, 'Dev')$$,
  'array order becomes priority 1..4'
);

select lives_ok(
  $$select public.set_emergency_contacts('[
    {"name": "Dev", "relationship": "neighbour", "phone_e164": "+919822222222"},
    {"name": "Priya", "relationship": "sister", "phone_e164": "+919812345678"}
  ]'::jsonb)$$,
  'reordering and removing in one call does not collide on the priority key'
);

select results_eq(
  $$select priority::int, name from public.emergency_contacts where user_id = auth.uid() order by priority$$,
  $$values (1, 'Dev'), (2, 'Priya')$$,
  'the list is replaced, not merged'
);

select throws_ok(
  $$select public.set_emergency_contacts('[
    {"name": "A", "relationship": "x", "phone_e164": "+919800000001"},
    {"name": "B", "relationship": "x", "phone_e164": "+919800000002"},
    {"name": "C", "relationship": "x", "phone_e164": "+919800000003"},
    {"name": "D", "relationship": "x", "phone_e164": "+919800000004"},
    {"name": "E", "relationship": "x", "phone_e164": "+919800000005"}
  ]'::jsonb)$$,
  '22023',
  null,
  'a fifth contact is rejected'
);

select is(
  (select count(*)::int from public.emergency_contacts where user_id = auth.uid()),
  2,
  'a rejected save leaves the previous list untouched'
);

select throws_ok(
  $$select public.set_emergency_contacts('[{"name": "Bad", "relationship": "x", "phone_e164": "12345"}]'::jsonb)$$,
  '23514',
  null,
  'the phone-number check still applies through the function'
);

select throws_ok(
  format(
    'insert into public.emergency_contacts (user_id, priority, name, relationship, phone_e164) values (%L, 5, %L, %L, %L)',
    :'alice_id'::text, 'Eve', 'x', '+919800000009'
  ),
  '23514',
  null,
  'priority must be between 1 and 4'
);

select lives_ok(
  $$select public.set_emergency_contacts('[]'::jsonb)$$,
  'an empty list removes every contact'
);

-- Bob's list is his own: Alice's calls never touch it.
select tests.login_as(:'bob_id'::uuid);
select public.set_emergency_contacts('[{"name": "Mum", "relationship": "mother", "phone_e164": "+919833333333"}]'::jsonb);
select tests.login_as(:'alice_id'::uuid);
select public.set_emergency_contacts('[{"name": "Priya", "relationship": "sister", "phone_e164": "+919812345678"}]'::jsonb);
select tests.logout();

select is(
  (select count(*)::int from public.emergency_contacts where user_id = :'bob_id'::uuid),
  1,
  'saving one user''s list leaves another user''s list alone'
);

select tests.login_as_anon();
select throws_ok(
  $$select public.set_emergency_contacts('[]'::jsonb)$$,
  '42501',
  null,
  'anonymous callers cannot use set_emergency_contacts (no execute grant)'
);
select tests.logout();

select * from finish();
rollback;
