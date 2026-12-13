-- Pagos al exterior con tasa elegida e impuesto asumido (13-dic-2026).
-- El contador pidió revisión manual en los pagos al exterior: al registrar el gasto se elige la tasa de ISR y si se
-- descuenta al proveedor o la asume Mindfreak (la plataforma cobra el total: Google, Meta, software con tarjeta).
-- La elección viaja en fiscal_snapshot.foreign_retention (se guarda junto con el gasto, también en create_card_expense);
-- este trigger la copia a columnas para reportes. No toca el motor fiscal ni las reglas.
alter table public.expenses
  add column if not exists foreign_retention_mode text,
  add column if not exists isr_assumed numeric(14,2) not null default 0,
  add column if not exists itbis_assumed numeric(14,2) not null default 0;

alter table public.expenses drop constraint if exists expenses_foreign_retention_check;
alter table public.expenses add constraint expenses_foreign_retention_check
  check ((foreign_retention_mode is null or foreign_retention_mode in ('WITHHELD', 'ASSUMED'))
         and isr_assumed >= 0 and itbis_assumed >= 0);

comment on column public.expenses.foreign_retention_mode is 'Pago al exterior: WITHHELD = ISR descontado al proveedor; ASSUMED = lo asume Mindfreak.';
comment on column public.expenses.isr_assumed is 'ISR del pago al exterior que asume Mindfreak (no se descuenta al proveedor; costo y deuda con la DGII).';
comment on column public.expenses.itbis_assumed is 'ITBIS de servicios del exterior (18 %) que asume Mindfreak, si se marcó.';

create or replace function public.sync_foreign_retention()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  fr jsonb := new.fiscal_snapshot -> 'foreign_retention';
begin
  if fr is not null and jsonb_typeof(fr) = 'object' then
    new.foreign_retention_mode := fr ->> 'mode';
    new.isr_assumed := case when fr ->> 'mode' = 'ASSUMED' then coalesce((fr ->> 'isr')::numeric, 0) else 0 end;
    new.itbis_assumed := coalesce((fr ->> 'itbis_assumed')::numeric, 0);
    new.fiscal_override_reason := coalesce(new.fiscal_override_reason, fr ->> 'reason');
    new.fiscal_overridden_at := coalesce(new.fiscal_overridden_at, now());
    new.fiscal_overridden_by := coalesce(new.fiscal_overridden_by, auth.uid());
  else
    new.foreign_retention_mode := null;
    new.isr_assumed := 0;
    new.itbis_assumed := 0;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_foreign_retention on public.expenses;
create trigger trg_sync_foreign_retention
  before insert or update of fiscal_snapshot on public.expenses
  for each row execute function public.sync_foreign_retention();
