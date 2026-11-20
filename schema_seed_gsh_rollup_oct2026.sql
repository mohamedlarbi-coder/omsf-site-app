-- ============================================================================
-- MINERVIUM — GSH monthly rollup, period ending October 2026
--
-- Source: "Good Spot/Hazard Report – OMSF & SUSS, October 2026"
--         Connect 6ix, developed by Michael Arduini, issued 9 Nov 2026.
--         RSSOM Key Metric Dashboard (p.1) and Appendix A (p.5).
--
-- The October report restates all ten months Jan–Oct at project level, so the
-- three matrix domains below are rewritten in full rather than appended to.
-- That way any figure Michael revised in an earlier month lands here too.
--
-- VERIFIED before writing. Every row total and every column total in the
-- source reconciles:
--     Hazard Classification   509   (10 rows x 10 months)
--     Hazard Type             509
--     Contributing Factors    720   (October column = 115, matches the text)
--     Event Type              960   (October column = 145, matches the text)
--
-- TWO THINGS THE SOURCE DOES NOT RECONCILE — recorded, not corrected:
--
--   1. Appendix A gives OMSF a total of 135 but lists only 39 OFI + 29 Good
--      Spots + 66 Hazards = 134. The project table carries 1 Property Damage
--      in October and SUSS reconciles exactly (7 + 3 = 10), so the Property
--      Damage is loaded against OMSF. That is the only assignment under which
--      both site totals and the project total of 145 hold.
--
--   2. The engagement row on p.2 sums to 144, not the stated 145: HS 47,
--      Supervisors 20, Metrolinx 27, Management 40, Sub 1, VFLT 9. One report
--      is unattributed. Engagement is NOT loaded here for that reason — it is
--      a separate seed, so a six-number table does not hold up 509 rows.
--
-- WHAT THIS FILE DOES NOT TOUCH:
--   Event Type for Jan–Sep. The October report gives the OMSF/SUSS split for
--   October only, so restating earlier months at project level would throw
--   away a per-site split that is already loaded. October is replaced; the
--   earlier months are left exactly as they are.
--
-- SAFE TO RE-RUN. One transaction, delete-then-insert for the periods it
-- owns, and a guard at the end that rolls the whole thing back if any code
-- written here has no definition in gsh_metrics — those rows would otherwise
-- vanish silently from v_gsh_series, which inner-joins on (domain, code).
--
-- IF IT FAILS with a period-registry exception, a month below has gone live
-- in gsh_periods: the app owns that month now and the rollup must not write
-- into it. Do not disable the trigger — narrow the range instead.
-- ============================================================================

begin;

-- ---------------------------------------------------------------- Event type
-- October only, split by site. Appendix A, p.5.

delete from public.gsh_monthly_rollup
 where domain = 'event_type'
   and period = date '2026-10-01';

insert into public.gsh_monthly_rollup (period, site_code, domain, code, count)
values
  (date '2026-10-01', 'OMSF', 'event_type', 'ofi',             39),
  (date '2026-10-01', 'OMSF', 'event_type', 'good_spot',       29),
  (date '2026-10-01', 'OMSF', 'event_type', 'hazard_report',   66),
  (date '2026-10-01', 'OMSF', 'event_type', 'property_damage',  1),
  (date '2026-10-01', 'SUSS', 'event_type', 'ofi',              7),
  (date '2026-10-01', 'SUSS', 'event_type', 'hazard_report',    3);

-- --------------------------------------------- Matrix domains, Jan–Oct 2026
-- Project level. The source report publishes these three tables for RSSOM
-- combined only — there is no OMSF/SUSS breakdown of them in any month, which
-- is why the site filter reads empty for historical months in the app.

delete from public.gsh_monthly_rollup
 where domain in ('hazard_class', 'tracking', 'factor')
   and period between date '2026-01-01' and date '2026-10-01';

insert into public.gsh_monthly_rollup (period, site_code, domain, code, count)
select make_date(2026, m.i, 1), 'RSSOM', s.domain, s.code, s.v[m.i]
from (values
  -- Hazard Classification ------------------------------ total 509
  --                              Jan Feb Mar Apr May Jun Jul Aug Sep Oct
  ('hazard_class','physical',      array[11,  8,  6,  8,  4,  2,  3,  0,  0,  6]),
  ('hazard_class','chemical',      array[ 0,  0,  0,  0,  1,  0,  0,  0,  0,  0]),
  ('hazard_class','biological',    array[ 0,  0,  0,  0,  0,  3,  2,  0,  0,  0]),
  ('hazard_class','ergonomic',     array[ 0,  1,  0,  0,  0,  0,  2,  0,  0,  0]),
  ('hazard_class','safety',        array[19, 21, 31, 32, 29, 49, 45, 39, 32, 51]),
  ('hazard_class','life_saving',   array[ 1,  1,  2,  2,  0,  9,  5,  6, 18,  7]),
  ('hazard_class','legislative',   array[ 1,  4, 11,  6,  0,  2,  0,  1,  2,  3]),
  ('hazard_class','environmental', array[ 0,  0,  2,  3,  6,  3,  2,  0,  5,  2]),
  ('hazard_class','psychosocial',  array[ 0,  0,  0,  0,  0,  0,  0,  0,  0,  0]),
  ('hazard_class','other',         array[ 0,  0,  0,  0,  0,  0,  0,  0,  0,  0]),

  -- Hazard Type / tracking ----------------------------- total 509
  --                              Jan Feb Mar Apr May Jun Jul Aug Sep Oct
  ('tracking','fall',              array[ 9,  5,  8,  6, 10, 11, 13, 14,  9, 12]),
  ('tracking','ppe',               array[ 0,  0,  3,  1,  0,  4,  1,  4,  2,  2]),
  ('tracking','housekeeping',      array[ 7,  8,  9, 10,  4, 13, 15,  4,  8, 11]),
  ('tracking','access_egress_control',
                                   array[ 4, 14, 11,  8,  4, 13, 11,  5,  6,  9]),
  ('tracking','moving_objects',    array[ 1,  1,  4,  3,  1,  2,  3,  3,  3,  5]),
  ('tracking','drop_objects',      array[ 0,  0,  0,  2,  1,  0,  2,  0,  4,  3]),
  ('tracking','mobile_equipment',  array[ 0,  0,  0,  2,  3,  5,  1,  2,  6,  4]),
  ('tracking','doc_policy',        array[ 3,  0,  3,  3,  1,  0,  0,  2,  0,  4]),
  ('tracking','tools',             array[ 1,  1,  1,  1,  0,  0,  0,  1,  1,  2]),
  ('tracking','other',             array[ 7,  6, 13, 15, 16, 20, 13, 11, 18, 17]),

  -- Contributing Factors ------------------------------- total 720
  --                              Jan Feb Mar Apr May Jun Jul Aug Sep Oct
  ('factor','communication',       array[ 5,  3,  3,  3,  1, 15,  8,  6,  8, 14]),
  ('factor','distraction',         array[ 0,  3,  4,  3,  4,  9,  2,  5,  4, 10]),
  ('factor','complacency',         array[ 7,  9, 16, 20, 21, 34, 24, 28, 26, 35]),
  ('factor','fatigue',             array[ 2,  0,  0,  1,  0,  0,  3,  1,  0,  0]),
  ('factor','lack_of_knowledge',   array[ 1, 13, 11,  9, 15, 19, 18, 11, 12, 10]),
  ('factor','lack_of_resources',   array[ 3,  9, 10,  7, 10, 20, 20, 13, 19, 20]),
  ('factor','lack_of_teamwork',    array[ 0,  1,  2,  0,  0,  1,  0,  0,  0,  2]),
  ('factor','lack_of_assertiveness',
                                   array[ 0,  1,  2,  5,  1,  4,  7, 11, 11, 15]),
  ('factor','time_pressure',       array[ 2,  5,  3,  7,  4,  8,  7,  7, 11,  9]),
  ('factor','other',               array[ 3,  0,  1,  2,  1,  0,  0,  0,  0,  0])
) as s(domain, code, v)
cross join generate_series(1, 10) as m(i)
where s.v[m.i] > 0;

-- ------------------------------------------------------------------- Guards

-- 1. Nothing written here may be invisible to the charts.
do $$
declare orphan text;
begin
  select string_agg(distinct r.domain || '/' || r.code, ', ')
    into orphan
    from public.gsh_monthly_rollup r
    left join public.gsh_metrics m
      on m.domain = r.domain and m.code = r.code
   where m.code is null;

  if orphan is not null then
    raise exception
      'Rollup codes with no gsh_metrics definition: %. Rolled back — these rows would not appear in v_gsh_series.',
      orphan;
  end if;
end $$;

-- 2. The three matrix domains must still add up to the published totals.
do $$
declare
  c int; t int; f int;
begin
  select coalesce(sum(count), 0) into c
    from public.gsh_monthly_rollup
   where domain = 'hazard_class'
     and period between date '2026-01-01' and date '2026-10-01';

  select coalesce(sum(count), 0) into t
    from public.gsh_monthly_rollup
   where domain = 'tracking'
     and period between date '2026-01-01' and date '2026-10-01';

  select coalesce(sum(count), 0) into f
    from public.gsh_monthly_rollup
   where domain = 'factor'
     and period between date '2026-01-01' and date '2026-10-01';

  if c <> 509 or t <> 509 or f <> 720 then
    raise exception
      'Jan–Oct totals do not match the October report (classification %, tracking %, factors % — expected 509, 509, 720). Rolled back.',
      c, t, f;
  end if;
end $$;

commit;
