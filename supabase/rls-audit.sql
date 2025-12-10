-- =============================================
-- DAP APP - RLS (Row Level Security) AUDIT
-- Run this in Supabase SQL Editor
-- =============================================

-- 1. CHECK WHICH TABLES HAVE RLS ENABLED
-- =============================================
SELECT 
  schemaname,
  tablename,
  CASE WHEN rowsecurity THEN '✅ Enabled' ELSE '❌ DISABLED' END as rls_status
FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY tablename;

-- 2. LIST ALL RLS POLICIES
-- =============================================
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual::text as using_expression,
  with_check::text as with_check_expression
FROM pg_policies 
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 3. TABLES WITHOUT ANY POLICIES (SECURITY RISK!)
-- =============================================
SELECT 
  t.tablename as "⚠️ Table Without Policies"
FROM pg_tables t
LEFT JOIN pg_policies p ON t.tablename = p.tablename AND t.schemaname = p.schemaname
WHERE t.schemaname = 'public' 
  AND t.rowsecurity = true
  AND p.policyname IS NULL;

-- 4. CHECK EXPECTED TABLES EXIST
-- =============================================
SELECT 
  table_name,
  CASE 
    WHEN table_name IN ('duels', 'check_ins', 'profiles', 'notifications', 
                        'friend_requests', 'reactions', 'comments', 'feed_events')
    THEN '✅ Expected'
    ELSE '📋 Additional'
  END as status
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_type = 'BASE TABLE'
ORDER BY status DESC, table_name;

-- 5. CHECK RPC FUNCTIONS EXIST
-- =============================================
SELECT 
  routine_name,
  routine_type,
  data_type as return_type
FROM information_schema.routines 
WHERE routine_schema = 'public'
  AND routine_type = 'FUNCTION'
ORDER BY routine_name;

-- 6. VERIFY get_duel_stats FUNCTION EXISTS
-- =============================================
SELECT 
  CASE 
    WHEN EXISTS (
      SELECT 1 FROM information_schema.routines 
      WHERE routine_name = 'get_duel_stats' 
        AND routine_schema = 'public'
    ) 
    THEN '✅ get_duel_stats function exists'
    ELSE '❌ get_duel_stats function MISSING - app will break!'
  END as function_status;

-- 7. CHECK STORAGE BUCKETS
-- =============================================
SELECT 
  id as bucket_name,
  public as is_public,
  CASE WHEN public THEN '⚠️ Public' ELSE '🔒 Private' END as access_level
FROM storage.buckets
ORDER BY id;

-- 8. STORAGE BUCKET POLICIES
-- =============================================
SELECT 
  bucket_id,
  name as policy_name,
  definition
FROM storage.policies
ORDER BY bucket_id, name;

-- =============================================
-- RECOMMENDED RLS POLICIES (if missing)
-- =============================================

/*
-- Enable RLS on all tables
ALTER TABLE duels ENABLE ROW LEVEL SECURITY;
ALTER TABLE check_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE friend_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE feed_events ENABLE ROW LEVEL SECURITY;

-- Example policies (adjust to your needs):

-- Profiles: Users can read all profiles, update their own
CREATE POLICY "Public profiles are viewable by everyone"
  ON profiles FOR SELECT
  USING (true);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

-- Duels: Users can see their own duels
CREATE POLICY "Users can view their duels"
  ON duels FOR SELECT
  USING (auth.uid() = creator_id OR auth.uid() = opponent_id);

CREATE POLICY "Users can create duels"
  ON duels FOR INSERT
  WITH CHECK (auth.uid() = creator_id);

-- Check-ins: Users can see check-ins for their duels
CREATE POLICY "Users can view check-ins for their duels"
  ON check_ins FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM duels 
      WHERE duels.id = check_ins.duel_id 
        AND (duels.creator_id = auth.uid() OR duels.opponent_id = auth.uid())
    )
  );

CREATE POLICY "Users can create their own check-ins"
  ON check_ins FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Notifications: Users can only see their own
CREATE POLICY "Users can view own notifications"
  ON notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own notifications"
  ON notifications FOR UPDATE
  USING (auth.uid() = user_id);
*/
