-- Permanently removes entries 30 days after they were deleted, once a day.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'remove-old-deleted-entries',
  '17 3 * * *',
  'select private.remove_old_deleted_entries()'
);
