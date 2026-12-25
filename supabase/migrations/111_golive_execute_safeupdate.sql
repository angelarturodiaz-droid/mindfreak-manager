-- 111 · Arreglo de la limpieza del Go-Live (25-dic-2026, hallado en el ensayo en la base de pruebas)
-- Supabase rechaza un DELETE sin WHERE que llega por la API («DELETE requires a WHERE clause», extensión pg_safeupdate).
-- golive_execute borraba los intentos de entrada con `delete from public.auth_login_attempts;` y por eso la limpieza
-- completa fallaba y se deshacía entera (no borraba nada). Se reemplaza la función con esa línea como
-- `... where true` (mismo efecto). El resto de la función queda idéntico a la migración 104.
-- No destructiva: solo reemplaza la definición de la función; no borra nada al aplicarse.

create or replace function public.golive_execute(p_preview_id uuid, p_company_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company uuid := public.golive_assert_allowed(true);
  v_preview public.golive_cleanup_runs;
  v_backup uuid;
  v_name text;
  v_counts jsonb;
  v_files jsonb;
  v_orphans jsonb;
  v_run uuid;
  v_sup uuid[];
  v_ast uuid[];
  v_doc uuid[];
begin
  select * into v_preview from public.golive_cleanup_runs
   where id = p_preview_id and company_id = v_company and mode = 'PREVIEW' and run_by = auth.uid();
  if v_preview.id is null or v_preview.created_at < now() - interval '30 minutes' then
    raise exception 'golive_preview_expired: haz la vista previa otra vez (vale 30 minutos).' using errcode = 'P0001';
  end if;

  select id into v_backup from public.backup_runs
   where company_id = v_company and kind = 'FULL' and status = 'COMPLETADO' and started_at > now() - interval '24 hours'
   order by started_at desc limit 1;
  if v_backup is null then
    raise exception 'golive_needs_backup: primero crea un respaldo completo (Configuración → Copias de seguridad). Debe ser de las últimas 24 horas.' using errcode = 'P0001';
  end if;

  select name into v_name from public.companies where id = v_company;
  if lower(btrim(coalesce(p_company_name, ''))) <> lower(btrim(v_name)) then
    raise exception 'golive_confirm_name: escribe el nombre de la empresa exactamente como aparece.' using errcode = 'P0001';
  end if;

  v_counts := public.golive_counts(v_company);
  -- La auditoría, los avisos y los intentos de entrada cambian solos con el uso: no cuentan para la comparación.
  if (select jsonb_agg(c) from jsonb_array_elements(v_counts) c
       where c ->> 'key' not in ('audit_logs', 'notifications', 'auth_login_attempts'))
     is distinct from
     (select jsonb_agg(c) from jsonb_array_elements(v_preview.counts) c
       where c ->> 'key' not in ('audit_logs', 'notifications', 'auth_login_attempts')) then
    raise exception 'golive_changed: los datos cambiaron desde la vista previa. Hazla otra vez.' using errcode = 'P0001';
  end if;
  v_files := public.golive_file_list(v_company);

  -- Conjuntos que dependen de otras tablas: se calculan ANTES de borrar.
  select array_agg(x) into v_sup from public.golive_supplier_ids(v_company) x;
  select array_agg(x) into v_ast from public.golive_asset_ids(v_company) x;
  select array_agg(x) into v_doc from public.golive_document_ids(v_company) x;
  v_sup := coalesce(v_sup, '{}'); v_ast := coalesce(v_ast, '{}'); v_doc := coalesce(v_doc, '{}');

  -- Sin disparadores (candados de documentos emitidos, avisos, bitácoras): se borra todo explícitamente, hijos antes
  -- que padres, y al final se comprueba que no quedó ninguna referencia rota (si queda una, se deshace todo).
  set local session_replication_role = replica;

  delete from public.bank_transactions where company_id = v_company;
  delete from public.customer_payment_withholdings where company_id = v_company;
  delete from public.customer_payments where company_id = v_company;
  delete from public.customer_advance_movements where company_id = v_company;
  delete from public.customer_advances where company_id = v_company;
  delete from public.supplier_payments where company_id = v_company;
  delete from public.payment_correction_requests where company_id = v_company;
  delete from public.invoice_collection_history where company_id = v_company;
  delete from public.invoice_items where invoice_id in (select id from public.invoices where company_id = v_company);
  delete from public.invoices where company_id = v_company;
  delete from public.delivery_receipt_items where company_id = v_company;
  delete from public.delivery_receipts where company_id = v_company;
  delete from public.project_survey_answers where company_id = v_company;
  delete from public.project_surveys where company_id = v_company;
  delete from public.tasks where company_id = v_company;
  delete from public.activities where company_id = v_company;
  delete from public.project_items where project_id in (select id from public.projects where company_id = v_company);
  delete from public.quotation_items where quotation_id in (select id from public.quotations where company_id = v_company);
  delete from public.projects where company_id = v_company;
  delete from public.quotations where company_id = v_company;
  delete from public.asset_events where asset_id = any (v_ast);
  delete from public.assets where id = any (v_ast);
  update public.assets set expense_id = null where company_id = v_company and expense_id is not null;
  delete from public.expenses where company_id = v_company;
  delete from public.approvals where company_id = v_company;
  delete from public.notifications where company_id = v_company;
  delete from public.reminder_log where company_id = v_company;
  delete from public.import_batches where company_id = v_company;
  delete from public.exchange_rates where company_id = v_company;
  delete from public.client_contacts where company_id = v_company;
  delete from public.clients where company_id = v_company;
  delete from public.supplier_tags where supplier_id = any (v_sup);
  delete from public.supplier_contacts where supplier_id = any (v_sup);
  delete from public.suppliers where id = any (v_sup);
  delete from public.bank_accounts where company_id = v_company;
  update public.suppliers set cover_document_id = null where company_id = v_company and cover_document_id = any (v_doc);
  update public.assets set cover_document_id = null where company_id = v_company and cover_document_id = any (v_doc);
  delete from public.documents where id = any (v_doc);
  delete from public.auth_login_attempts where true;
  delete from public.audit_logs where company_id = v_company;

  set local session_replication_role = origin;

  v_orphans := public.golive_fk_orphans();
  if jsonb_array_length(v_orphans) > 0 then
    raise exception 'golive_orphans: quedaron referencias rotas (%); no se borró nada.', v_orphans::text using errcode = 'P0001';
  end if;

  insert into public.golive_cleanup_runs (company_id, mode, status, counts, kept, lists, files, files_left,
                                          preview_id, backup_run_id, run_by, finished_at)
  values (v_company, 'EXECUTE', case when jsonb_array_length(v_files) > 0 then 'STORAGE_PENDING' else 'DONE' end,
          v_counts, v_preview.kept, v_preview.lists, v_files, jsonb_array_length(v_files), p_preview_id, v_backup, auth.uid(),
          case when jsonb_array_length(v_files) > 0 then null else now() end)
  returning id into v_run;

  -- Primer registro de la auditoría nueva.
  insert into public.audit_logs (company_id, user_id, action, entity_type, entity_id, new_values)
  values (v_company, auth.uid(), 'GO_LIVE_CLEANUP', 'golive_cleanup', v_run,
          jsonb_build_object('counts', v_counts, 'backup_run_id', v_backup, 'files', jsonb_array_length(v_files)));

  return jsonb_build_object('run_id', v_run, 'files', v_files, 'counts', v_counts);
end;
$$;
