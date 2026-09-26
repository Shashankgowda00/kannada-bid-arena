CREATE TABLE public.auction_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  completion_key text NOT NULL UNIQUE,
  tournament_name text NOT NULL,
  completed_at timestamptz NOT NULL,
  notes text NOT NULL DEFAULT '',
  summary text NOT NULL DEFAULT '',
  created_by uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.auction_reports TO authenticated;
GRANT ALL ON public.auction_reports TO service_role;

ALTER TABLE public.auction_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auction reports readable by admins"
ON public.auction_reports
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "auction reports insertable by admins"
ON public.auction_reports
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') AND created_by = auth.uid());

CREATE POLICY "auction reports editable by admins"
ON public.auction_reports
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX auction_reports_completed_at_idx ON public.auction_reports (completed_at DESC);