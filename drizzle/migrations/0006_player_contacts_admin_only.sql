CREATE TABLE public.player_contacts (
  player_id uuid PRIMARY KEY REFERENCES public.players(id) ON DELETE CASCADE,
  phone text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.player_contacts TO authenticated;
GRANT ALL ON public.player_contacts TO service_role;
ALTER TABLE public.player_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "player contacts readable by admins" ON public.player_contacts FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
INSERT INTO public.player_contacts (player_id, phone) SELECT id, phone FROM public.players WHERE phone IS NOT NULL AND phone <> '';
UPDATE public.players SET phone = NULL WHERE phone IS NOT NULL;
COMMENT ON COLUMN public.players.phone IS 'DEPRECATED: phone numbers live in player_contacts (admin-only)';