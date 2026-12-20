create table public.award_rooms (
 id uuid primary key, body jsonb not null, rev integer not null default 0
);
alter table public.award_rooms enable row level security;
revoke all on public.award_rooms from anon,authenticated;
grant select,insert,update on public.award_rooms to service_role;

-- Only a revision signal crosses the Realtime boundary.
create table public.award_ticks(id uuid primary key, rev integer not null);
alter table public.award_ticks enable row level security;
revoke all on public.award_ticks from anon,authenticated;
grant select on public.award_ticks to authenticated;
grant select,insert,update on public.award_ticks to service_role;
create function public.award_member(room_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from public.award_rooms where id=room_id and (body->'users') ? auth.uid()::text)
$$;
revoke execute on function public.award_member from public,anon;
grant execute on function public.award_member to authenticated;
create policy members on public.award_ticks for select to authenticated using(public.award_member(id));
alter publication supabase_realtime add table public.award_ticks;

create function public.award_commit() returns trigger language plpgsql set search_path='' as $$
declare ms bigint := floor(extract(epoch from clock_timestamp())*1000);
begin
 if tg_op='UPDATE' then
  if (old.body->>'closed')::bigint>0 and (new.body->'votes'<>old.body->'votes' or new.body->'closed'<>old.body->'closed') then raise exception 'frozen'; end if;
  if new.body->'votes'<>old.body->'votes' and ms >= (old.body->>'deadline')::bigint then raise exception 'expired'; end if;
  new.rev:=old.rev+1;
 end if;
 if (new.body->>'closed')::bigint=0 and ms >= (new.body->>'deadline')::bigint then
  new.body:=jsonb_set(new.body,'{closed}',new.body->'deadline');
 end if;
 insert into public.award_ticks values(new.id,new.rev) on conflict(id) do update set rev=excluded.rev;
 return new;
end $$;
create trigger commit_room before insert or update on public.award_rooms for each row execute function public.award_commit();

create extension if not exists pg_cron;
select cron.schedule('close-awards','* * * * *',$$
 update public.award_rooms set body=body where (body->>'closed')::bigint=0 and (body->>'deadline')::bigint<=extract(epoch from now())*1000
$$);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('awards','awards',false,10000000,array['image/png']);
create policy own_award_insert on storage.objects for insert to authenticated with check(bucket_id='awards' and (storage.foldername(name))[1]=auth.uid()::text);
create policy own_award_read on storage.objects for select to authenticated using(bucket_id='awards' and (storage.foldername(name))[1]=auth.uid()::text);
