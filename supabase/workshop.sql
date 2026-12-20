create schema if not exists workshop_private;
revoke all on schema workshop_private from public, anon, authenticated;
create table workshop_private.rooms (
 name text primary key, rev integer not null, body json not null
);
create table workshop_private.presence (
 room text not null, actor text not null, seen timestamptz not null, primary key(room,actor)
);
alter table workshop_private.rooms enable row level security;
alter table workshop_private.presence enable row level security;
create function public.workshop(secret text, bucket text, known integer default -1, draft json default null, heartbeat text default null)
returns json language plpgsql security definer set search_path = '' as $$
declare result json;
begin
 if secret is null or encode(sha256(convert_to(secret,'UTF8')),'hex') <> 'REPLACE_SHA256' then
  raise insufficient_privilege;
 end if;
 if draft is not null then
  if known=-1 then
   insert into workshop_private.rooms values(bucket,0,draft) on conflict do nothing;
  else
   update workshop_private.rooms set rev=known+1,body=draft where name=bucket and rev=known;
  end if;
  return json_build_object('saved',found);
 end if;
 if heartbeat is not null then
  insert into workshop_private.presence values(bucket,heartbeat,now())
  on conflict(room,actor) do update set seen=excluded.seen;
 end if;
 select json_build_object('rev',r.rev,'body',case when r.rev<>known then r.body end,
 'active',(select coalesce(json_agg(actor order by actor),'[]'::json) from workshop_private.presence
 where room=bucket and seen>now()-interval '30 seconds')) into result
 from workshop_private.rooms r where name=bucket;
 return coalesce(result,'{"rev":-1}'::json);
end $$;
revoke all on function public.workshop(text,text,integer,json,text) from public,authenticated;
grant execute on function public.workshop(text,text,integer,json,text) to anon;
notify pgrst, 'reload schema';
