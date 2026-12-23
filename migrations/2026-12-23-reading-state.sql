-- GearUp reader v3: remembers which topics, answers and figures a reader has done (also for the free chapters).
-- Only adds one column. Existing rows, policies and the current site are not affected.
alter table public.progress add column if not exists data jsonb not null default '{}'::jsonb;
alter table public.progress add constraint progress_data_size check (pg_column_size(data) < 60000) not valid;
comment on column public.progress.data is 'Reader state: r topics read, a test answers, k spoken answers, g figures solved, freeDone/freeTotal, where, next';
