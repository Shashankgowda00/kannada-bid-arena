ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS owner_email text,
  ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'APPROVED';

UPDATE public.teams SET approval_status = 'APPROVED' WHERE approval_status IS NULL;