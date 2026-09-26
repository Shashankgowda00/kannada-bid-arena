ALTER TABLE public.auction_reports
ADD COLUMN report_data jsonb NOT NULL DEFAULT '{}'::jsonb;