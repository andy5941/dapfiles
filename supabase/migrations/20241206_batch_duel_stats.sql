-- =============================================
-- BATCH DUEL STATS FUNCTION
-- Fixes N+1 query problem by fetching all duel stats in one query
-- Run this in Supabase SQL Editor
-- =============================================

-- Drop existing function if it exists (for updates)
DROP FUNCTION IF EXISTS get_all_user_duel_stats(UUID);

-- Create the batch function
CREATE OR REPLACE FUNCTION get_all_user_duel_stats(p_user_id UUID)
RETURNS TABLE (
  duel_id UUID,
  my_check_ins INTEGER,
  opponent_check_ins INTEGER,
  has_checked_in_today BOOLEAN,
  opponent_has_checked_in_today BOOLEAN,
  my_recent_check_in JSONB,
  opponent_recent_check_in JSONB
) AS $$
DECLARE
  today_date DATE := CURRENT_DATE;
BEGIN
  RETURN QUERY
  WITH user_duels AS (
    -- Get all active duels for this user
    SELECT 
      d.id,
      d.creator_id,
      d.opponent_id,
      CASE WHEN d.creator_id = p_user_id THEN d.opponent_id ELSE d.creator_id END as opponent_user_id
    FROM duels d
    WHERE (d.creator_id = p_user_id OR d.opponent_id = p_user_id)
      AND d.status = 'active'
  ),
  check_in_counts AS (
    -- Count check-ins per user per duel
    SELECT 
      ci.duel_id,
      ci.user_id,
      COUNT(*)::INTEGER as check_in_count,
      MAX(ci.check_in_date) as last_check_in_date
    FROM check_ins ci
    WHERE ci.duel_id IN (SELECT id FROM user_duels)
    GROUP BY ci.duel_id, ci.user_id
  ),
  recent_check_ins AS (
    -- Get most recent check-in photo for each user in each duel
    SELECT DISTINCT ON (ci.duel_id, ci.user_id)
      ci.duel_id,
      ci.user_id,
      jsonb_build_object(
        'photo_url', ci.photo_url,
        'check_in_date', ci.check_in_date,
        'caption', ci.caption
      ) as check_in_data
    FROM check_ins ci
    WHERE ci.duel_id IN (SELECT id FROM user_duels)
    ORDER BY ci.duel_id, ci.user_id, ci.check_in_date DESC
  ),
  today_check_ins AS (
    -- Check who has checked in today
    SELECT 
      ci.duel_id,
      ci.user_id
    FROM check_ins ci
    WHERE ci.duel_id IN (SELECT id FROM user_duels)
      AND ci.check_in_date = today_date
  )
  SELECT 
    ud.id as duel_id,
    COALESCE(my_counts.check_in_count, 0)::INTEGER as my_check_ins,
    COALESCE(opp_counts.check_in_count, 0)::INTEGER as opponent_check_ins,
    EXISTS(SELECT 1 FROM today_check_ins tc WHERE tc.duel_id = ud.id AND tc.user_id = p_user_id) as has_checked_in_today,
    EXISTS(SELECT 1 FROM today_check_ins tc WHERE tc.duel_id = ud.id AND tc.user_id = ud.opponent_user_id) as opponent_has_checked_in_today,
    my_recent.check_in_data as my_recent_check_in,
    opp_recent.check_in_data as opponent_recent_check_in
  FROM user_duels ud
  LEFT JOIN check_in_counts my_counts ON my_counts.duel_id = ud.id AND my_counts.user_id = p_user_id
  LEFT JOIN check_in_counts opp_counts ON opp_counts.duel_id = ud.id AND opp_counts.user_id = ud.opponent_user_id
  LEFT JOIN recent_check_ins my_recent ON my_recent.duel_id = ud.id AND my_recent.user_id = p_user_id
  LEFT JOIN recent_check_ins opp_recent ON opp_recent.duel_id = ud.id AND opp_recent.user_id = ud.opponent_user_id;
END;
$$ LANGUAGE plpgsql STABLE;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION get_all_user_duel_stats(UUID) TO authenticated;

-- Add comment for documentation
COMMENT ON FUNCTION get_all_user_duel_stats IS 'Returns all duel stats for a user in a single query. Fixes N+1 query problem.';

-- =============================================
-- VERIFICATION QUERY
-- Run this to test the function works
-- =============================================
-- SELECT * FROM get_all_user_duel_stats('your-user-id-here');
