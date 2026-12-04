-- Run once in the Supabase SQL Editor.
-- Two columns for the forgot-password flow. Only the HASH of the token is stored.
ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS reset_token_hash text,
    ADD COLUMN IF NOT EXISTS reset_expires_at timestamptz;
