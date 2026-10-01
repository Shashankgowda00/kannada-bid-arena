ALTER TABLE public.players ADD COLUMN phone text;
COMMENT ON COLUMN public.players.phone IS 'Contact phone number entered by the auctioneer in the player form';