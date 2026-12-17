-- Forward-only migration: update Daily Leaderboard ranking priority to points-first.
-- Preserves all existing daily_leaderboard_entries rows, user progress, streaks, and RLS policies.
--
-- New deterministic ordering:
--   1. total_points DESC
--   2. last_completed_at ASC (exact point ties broken by earlier completion)
--   3. user_id ASC (stable final tie-breaker)
-- games_completed remains stored and returned for display only and does not affect rank.

DROP INDEX IF EXISTS public.daily_leaderboard_date_rank_idx;

CREATE INDEX IF NOT EXISTS daily_leaderboard_date_rank_idx
  ON public.daily_leaderboard_entries (
    activity_date,
    total_points DESC,
    last_completed_at ASC,
    user_id ASC
  );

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
  is_current_user BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
  v_leaderboard_date DATE;
  v_safe_limit INTEGER := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Always evaluate shared daily standings in Asia/Kolkata regardless of viewer's personal streak_timezone.
  v_leaderboard_date := (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::DATE;

  RETURN QUERY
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
    (d.user_id = v_uid) AS is_current_user
  FROM public.daily_leaderboard_entries AS d
  JOIN public.profiles AS p ON p.id = d.user_id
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
