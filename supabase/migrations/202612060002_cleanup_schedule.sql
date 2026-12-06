create extension if not exists pg_cron;
select cron.schedule('bastion_daily_cleanup', '0 0 * * *', 'select public.bastion_prune()');
