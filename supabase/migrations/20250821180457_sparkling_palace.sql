/*
  # File Sharing Application Schema

  1. New Tables
    - `rooms`
      - `id` (uuid, primary key)
      - `code` (text, unique room code)
      - `created_at` (timestamp)
    - `files`
      - `id` (uuid, primary key) 
      - `room_id` (uuid, foreign key to rooms)
      - `original_name` (text, original filename)
      - `file_url` (text, URL to stored file)
      - `file_size` (bigint, file size in bytes)
      - `uploaded_at` (timestamp)
      - `expires_at` (timestamp, when file should be deleted)

  2. Security
    - Enable RLS on both tables
    - Add policies for public access (no authentication required)
    - Add function to clean up expired files
*/

-- Create rooms table
CREATE TABLE IF NOT EXISTS rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Create files table
CREATE TABLE IF NOT EXISTS files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid REFERENCES rooms(id) ON DELETE CASCADE,
  original_name text NOT NULL,
  file_url text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0,
  uploaded_at timestamptz DEFAULT now(),
  expires_at timestamptz DEFAULT (now() + interval '30 minutes')
);

-- Enable RLS
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE files ENABLE ROW LEVEL SECURITY;

-- Create policies for public access (no auth required)
CREATE POLICY "Anyone can create rooms"
  ON rooms
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Anyone can read rooms"
  ON rooms
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Anyone can manage files"
  ON files
  FOR ALL
  TO anon
  USING (true)
  WITH CHECK (true);

-- Function to clean up expired files
CREATE OR REPLACE FUNCTION cleanup_expired_files()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  DELETE FROM files WHERE expires_at < now();
END;
$$;

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_files_room_id ON files(room_id);
CREATE INDEX IF NOT EXISTS idx_files_expires_at ON files(expires_at);
CREATE INDEX IF NOT EXISTS idx_rooms_code ON rooms(code);