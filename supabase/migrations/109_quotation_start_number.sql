-- 109 · Próximo número de cotización (22-dic-2026)
-- Permite seguir la numeración anterior al sistema: la próxima cotización será este número
-- (o el siguiente al último usado, si es mayor). Nulo = como antes (último + 1, desde COT-0001).
-- No destructiva: solo agrega una columna opcional.
alter table public.companies
  add column if not exists quotation_start_number integer
  check (quotation_start_number is null or (quotation_start_number between 1 and 999999));

comment on column public.companies.quotation_start_number is
  'Número mínimo de la próxima cotización (COT-NNNN). Nulo = último usado + 1.';
