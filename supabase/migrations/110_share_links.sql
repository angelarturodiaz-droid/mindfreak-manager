-- 110 · Enlaces para compartir por el dominio propio (25-dic-2026, paso b6 de la salida)
-- El enlace que se manda al cliente pasa de «…supabase.co/storage/…» a «business.mindfreakevents.com/d/COT-0135-<código>».
-- La app guarda aquí el enlace interno firmado (lo crea el usuario con su sesión) y lo entrega desde su propio dominio:
-- el cliente nunca ve «supabase». Cada enlace vence (30 días por defecto) y se puede desactivar.
-- No usa la llave de servicio: la consulta pública pasa por una función que solo devuelve un enlace vigente.
-- No destructiva: tabla y función nuevas.

create table if not exists public.share_links (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  entity_type text not null check (entity_type in ('quotation', 'invoice')),
  entity_id uuid not null,
  label text not null,
  file_name text not null,
  storage_path text not null,
  signed_url text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  revoked_by uuid references public.profiles(id),
  created_by uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  last_accessed_at timestamptz,
  access_count integer not null default 0
);

create index if not exists share_links_entity_idx on public.share_links (company_id, entity_type, entity_id, created_at desc);

comment on table public.share_links is
  'Enlaces públicos para compartir PDFs desde el dominio propio (/d/<etiqueta>-<token>). Vencen y se pueden desactivar.';

alter table public.share_links enable row level security;

create policy share_links_select on public.share_links
  for select using (company_id in (select public.user_company_ids()));

create policy share_links_insert on public.share_links
  for insert with check (
    company_id in (select public.user_company_ids())
    and created_by = auth.uid()
    and (public.has_permission('quotations.view') or public.has_permission('invoices.view'))
  );

create policy share_links_update on public.share_links
  for update using (company_id in (select public.user_company_ids()))
  with check (company_id in (select public.user_company_ids()));
-- Sin política de borrado: un enlace se desactiva, no se borra.

-- Consulta pública del enlace (sin sesión): solo si está vigente y el PDF sigue registrado.
create or replace function public.resolve_share_link(p_token text)
returns table (signed_url text, file_name text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link public.share_links;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then
    return;
  end if;
  select * into v_link from public.share_links l
   where l.token = p_token
     and l.revoked_at is null
     and l.expires_at > now()
     and exists (select 1 from public.documents d where d.company_id = l.company_id and d.storage_path = l.storage_path);
  if not found then
    return;
  end if;
  update public.share_links set access_count = access_count + 1, last_accessed_at = now() where id = v_link.id;
  return query select v_link.signed_url, v_link.file_name;
end;
$$;

revoke all on function public.resolve_share_link(text) from public;
grant execute on function public.resolve_share_link(text) to anon, authenticated;
