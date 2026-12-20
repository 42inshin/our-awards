-- Award names are already stored with each created ceremony.
-- Only explicitly contributed names used by at least three distinct hosts
-- are eligible. The function returns names, never room or account data.
create function public.popular_award_names()
returns table(name text)
language sql stable security invoker set search_path=''
as $$
  select award.value
  from public.award_rooms as room
  cross join lateral jsonb_array_elements_text(room.body->'awards') as award(value)
  where room.body->>'contributeAwards' = 'true'
    and length(award.value) between 2 and 24
    and award.value ~ '^[가-힣A-Za-z ]+$'
  group by award.value
  having count(distinct room.body->'users'->>0) >= 3
  order by count(distinct room.body->'users'->>0) desc, award.value
  limit 100
$$;
revoke all on function public.popular_award_names() from public,anon,authenticated;
grant execute on function public.popular_award_names() to service_role;
