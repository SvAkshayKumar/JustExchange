-- =================================================================
--          COMPLETE SETUP SCRIPT FOR FILE SHARING APP
-- =================================================================
-- This script configures the entire Supabase backend including:
--   - Database tables (rooms, files)
--   - Row Level Security (RLS) policies
--   - Storage bucket and its policies
--   - Automated cleanup function and cron job
--
-- Prerequisites:
--   - 'pg_cron' extension must be enabled.
--   - 'pgcrypto' extension must be enabled.
-- =================================================================


-- =================================================================
-- SECTION 1: DATABASE TABLE CREATION
-- =================================================================

-- Create the 'rooms' table to store room information.
CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  created_at timestamptz DEFAULT now()
);

COMMENT ON TABLE public.rooms IS 'Stores information about each file sharing room.';


-- Create the 'files' table to store metadata about uploaded files.
CREATE TABLE IF NOT EXISTS public.files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  original_name text NOT NULL,
  file_url text NOT NULL,
  storage_path text NOT NULL UNIQUE,
  file_size bigint NOT NULL,
  uploaded_at timestamptz DEFAULT now(),
  expires_at timestamptz DEFAULT (now() + interval '30 minutes')
);

COMMENT ON TABLE public.files IS 'Stores metadata for each uploaded file.';
COMMENT ON COLUMN public.files.storage_path IS 'The exact path of the file in the Storage bucket.';
COMMENT ON COLUMN public.files.expires_at IS 'Timestamp when the file should be automatically deleted.';


-- =================================================================
-- SECTION 2: ROW LEVEL SECURITY (RLS)
-- =================================================================

-- Enable Row Level Security on both tables.
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to ensure a clean slate.
DROP POLICY IF EXISTS "Allow public read access on rooms" ON public.rooms;
DROP POLICY IF EXISTS "Allow public create access on rooms" ON public.rooms;
DROP POLICY IF EXISTS "Allow public read access on files" ON public.files;
DROP POLICY IF EXISTS "Allow public create access on files" ON public.files;
DROP POLICY IF EXISTS "Allow public delete access on files" ON public.files;

-- Create policies for the 'rooms' table.
CREATE POLICY "Allow public read access on rooms" ON public.rooms FOR SELECT TO public USING (true);
CREATE POLICY "Allow public create access on rooms" ON public.rooms FOR INSERT TO public WITH CHECK (true);

-- Create policies for the 'files' table.
CREATE POLICY "Allow public read access on files" ON public.files FOR SELECT TO public USING (true);
CREATE POLICY "Allow public create access on files" ON public.files FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public delete access on files" ON public.files FOR DELETE TO public USING (true);


-- =================================================================
-- SECTION 3: STORAGE BUCKET AND POLICIES
-- =================================================================

-- Create a PUBLIC storage bucket named 'files'.
-- ON CONFLICT DO NOTHING makes this command safe to re-run.
INSERT INTO storage.buckets (id, name, public)
VALUES ('files', 'files', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing storage policies to ensure a clean slate.
DROP POLICY IF EXISTS "Allow anonymous uploads on files bucket" ON storage.objects;
DROP POLICY IF EXISTS "Allow anonymous reads on files bucket" ON storage.objects;
DROP POLICY IF EXISTS "Allow anonymous deletes on files bucket" ON storage.objects;

-- Create policies for the 'files' bucket for anonymous users.
CREATE POLICY "Allow anonymous uploads on files bucket" ON storage.objects FOR INSERT TO anon WITH CHECK (bucket_id = 'files');
CREATE POLICY "Allow anonymous reads on files bucket" ON storage.objects FOR SELECT TO anon USING (bucket_id = 'files');
CREATE POLICY "Allow anonymous deletes on files bucket" ON storage.objects FOR DELETE TO anon USING (bucket_id = 'files');


-- =================================================================
-- SECTION 4: AUTOMATED CLEANUP FUNCTION AND CRON JOB
-- =================================================================

-- Create or replace the function to clean up expired files.
-- SECURITY DEFINER allows it to bypass RLS policies to delete any expired file.
CREATE OR REPLACE FUNCTION cleanup_expired_files()
RETURNS void AS $$
DECLARE
  expired_file RECORD;
BEGIN
  -- Loop through all files that have passed their expiration time.
  FOR expired_file IN SELECT id, storage_path FROM public.files WHERE expires_at <= now()
  LOOP
    -- First, delete the file from Storage using its path.
    -- This uses the built-in storage admin function.
    PERFORM storage.delete_object('files', expired_file.storage_path);
    
    -- Then, delete the record from the database table.
    DELETE FROM public.files WHERE id = expired_file.id;

    -- Log the cleanup action (optional, but good for debugging).
    RAISE NOTICE 'Cleaned up expired file: %', expired_file.storage_path;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION cleanup_expired_files() IS 'Deletes expired files from both the database and storage.';


-- Schedule the cleanup function to run every 5 minutes.
-- First, unschedule any existing job with the same name to prevent errors.
SELECT cron.unschedule('5-minute-cleanup');

-- Then, schedule the new job.
SELECT cron.schedule(
  '5-minute-cleanup',             -- The name for our cron job.
  '*/5 * * * *',                  -- The schedule: "every 5 minutes".
  'SELECT cleanup_expired_files()' -- The function to execute.
);

-- =================================================================
--                       SETUP SCRIPT COMPLETE
-- =================================================================