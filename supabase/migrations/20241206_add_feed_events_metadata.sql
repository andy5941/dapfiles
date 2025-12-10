-- Migration: Add metadata column to feed_events for challenge check-ins
-- This column stores photo_url, caption, habit_name, streak for challenge check-ins

-- Add metadata column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'feed_events' AND column_name = 'metadata'
    ) THEN
        ALTER TABLE feed_events ADD COLUMN metadata JSONB DEFAULT NULL;
    END IF;
END $$;

-- Create index for metadata queries (optional but improves performance)
CREATE INDEX IF NOT EXISTS idx_feed_events_metadata ON feed_events USING GIN (metadata);

-- Grant access to authenticated users
GRANT SELECT, INSERT, UPDATE ON feed_events TO authenticated;
