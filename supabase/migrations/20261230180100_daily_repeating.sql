-- Shortly after midnight in Germany. The database counts in UTC, where that is
-- 22:05 in summer and 23:05 in winter. The run that is not needed does nothing.
select cron.schedule(
  'add-due-entries',
  '5 22,23 * * *',
  'select public.add_due_entries()'
);
