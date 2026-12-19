-- Forward-only migration: add aggregated today_accuracy_percent to get_daily_leaderboard(INTEGER).
--
-- Safety & data preservation:
-- - Does NOT modify or delete any existing tables, rows, RLS policies, or user data.
-- - Does NOT change leaderboard ranking priority (remains total_points DESC, last_completed_at ASC, user_id ASC).
-- - Computes each player's daily accuracy server-side inside the existing SECURITY DEFINER RPC
--   using a single aggregated CTE over public.game_attempts so client RLS stays intact and
--   no individual attempts or answers are exposed.
--
-- Formula:
--   ROUND((SUM(correct_count)::NUMERIC / NULLIF(SUM(correct_count + incorrect_count), 0)) * 100, 1)
-- - Aggregates actual correct and answered counts across all eligible attempts today (Asia/Kolkata).
-- - Excludes skipped/unanswered questions (skipped_count).
-- - Excludes abandoned, interrupted, and rejected attempts.
-- - Returns NULL when no eligible answered questions exist (displayed as "—" in the UI).

DROP FUNCTION IF EXISTS public.get_daily_leaderboard(INTEGER);

CREATE FUNCTION public.get_daily_leaderboard(p_limit INTEGER DEFAULT 50)
RETURNS TABLE (
  rank BIGINT,
  user_id UUID,
  display_name TEXT,
  avatar_url TEXT,
  games_completed INTEGER,
  total_points INTEGER,
  last_completed_at TIMESTAMPTZ,
  activity_date DATE,
  streak_timezone TEXT,
  is_current_user BOOLEAN,
  today_accuracy_percent NUMERIC(5,2)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
  v_leaderboard_date DATE;
  v_day_start TIMESTAMPTZ;
  v_day_end TIMESTAMPTZ;
  v_safe_limit INTEGER := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Always evaluate shared daily standings and daily accuracy in Asia/Kolkata.
  v_leaderboard_date := (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::DATE;
  v_day_start := (v_leaderboard_date::TIMESTAMP AT TIME ZONE 'Asia/Kolkata');
  v_day_end := ((v_leaderboard_date + 1)::TIMESTAMP AT TIME ZONE 'Asia/Kolkata');

  RETURN QUERY
  WITH today_accuracy AS (
    SELECT
      ga.user_id,
      ROUND(
        (SUM(ga.correct_count)::NUMERIC / NULLIF(SUM(ga.correct_count + ga.incorrect_count), 0)) * 100,
        1
      )::NUMERIC(5,2) AS accuracy_percent
    FROM public.game_attempts AS ga
    WHERE ga.ended_at >= v_day_start
      AND ga.ended_at < v_day_end
      AND ga.status IN ('completed', 'expired')
      AND ga.verification_status <> 'rejected'
    GROUP BY ga.user_id
  )
  SELECT
    ROW_NUMBER() OVER (
      ORDER BY
        d.total_points DESC,
        d.last_completed_at ASC,
        d.user_id ASC
    ) AS rank,
    d.user_id,
    COALESCE(NULLIF(BTRIM(p.display_name), ''), 'AptiZaro Player') AS display_name,
    p.avatar_url,
    d.games_completed,
    d.total_points,
    d.last_completed_at,
    d.activity_date,
    'Asia/Kolkata'::TEXT AS streak_timezone,
    (d.user_id = v_uid) AS is_current_user,
    ta.accuracy_percent AS today_accuracy_percent
  FROM public.daily_leaderboard_entries AS d
  JOIN public.profiles AS p ON p.id = d.user_id
  LEFT JOIN today_accuracy AS ta ON ta.user_id = d.user_id
  WHERE d.activity_date = v_leaderboard_date
    AND d.games_completed > 0
  ORDER BY
    d.total_points DESC,
    d.last_completed_at ASC,
    d.user_id ASC
  LIMIT v_safe_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.get_daily_leaderboard(INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_daily_leaderboard(INTEGER) TO authenticated;

-- Refresh PostgREST schema cache so the new today_accuracy_percent column is served immediately.
NOTIFY pgrst, 'reload schema';
