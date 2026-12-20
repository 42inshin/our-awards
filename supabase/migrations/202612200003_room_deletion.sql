grant delete on public.award_rooms to service_role;
grant delete on public.award_ticks to service_role;

create function public.award_remove_tick() returns trigger
language plpgsql set search_path='' as $$
begin
  delete from public.award_ticks where id=old.id;
  return old;
end
$$;
create trigger remove_room_tick after delete on public.award_rooms
for each row execute function public.award_remove_tick();
