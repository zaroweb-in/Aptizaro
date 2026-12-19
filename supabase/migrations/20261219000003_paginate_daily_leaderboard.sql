-- Forward-only migration: paginate Daily Leaderboard beyond 50 players with global ranks,
-- total daily participant count, and independent current-user rank lookup.
--
-- Safety & data preservation:
-- - Does NOT modify or delete any existing tables, rows, RLS policies, or user data.
-- - Preserves exact ranking priority: total_points DESC, last_completed_at ASC, user_id ASC.
-- - Preserves today_accuracy_percent aggregation over public.game_attempts in Asia/Kolkata.
-- - Computes global ranks BEFORE applying OFFSET/LIMIT so page 2 begins at rank 51, not rank 1.
-- - Exposes only public leaderboard display fields (no emails or private attempt/answer rows).

DROP FUNCTION IF EXISTS public.get_daily_leaderboard(INTEGER);
DROP FUNCTION IF EXISTS public.get_daily_leaderboard(INTEGER, INTEGER);

CREATE FUNCTION public.get_daily_leaderboard(
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
)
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
  today_accuracy_percent NUMERIC(5,2),
  total_players BIGINT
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
  v_safe_offset INTEGER := GREATEST(COALESCE(p_offset, 0), 0);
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
  ),
  ranked AS (
    SELECT
      ROW_NUMBER() OVER (
        ORDER BY
          d.total_points DESC,
          d.last_completed_at ASC,
          d.user_id ASC
      ) AS rank,
      COUNT(*) OVER () AS total_players,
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
  )
  SELECT
    r.rank,
    r.user_id,
    r.display_name,
    r.avatar_url,
    r.games_completed,
    r.total_points,
    r.last_completed_at,
    r.activity_date,
    r.streak_timezone,
    r.is_current_user,
    r.today_accuracy_percent,
    r.total_players
  FROM ranked AS r
  ORDER BY r.rank ASC
  OFFSET v_safe_offset
  LIMIT v_safe_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.get_daily_leaderboard(INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_daily_leaderboard(INTEGER, INTEGER) TO authenticated;

-- Independent lookup returning the authenticated user's own global daily rank & summary
-- even when they are outside the currently loaded leaderboard page (e.g. rank #75 or #500).
DROP FUNCTION IF EXISTS public.get_my_daily_leaderboard_entry();

CREATE FUNCTION public.get_my_daily_leaderboard_entry()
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
  today_accuracy_percent NUMERIC(5,2),
  total_players BIGINT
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
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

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
    WHERE ga.user_id = v_uid
      AND ga.ended_at >= v_day_start
      AND ga.ended_at < v_day_end
      AND ga.status IN ('completed', 'expired')
      AND ga.verification_status <> 'rejected'
    GROUP BY ga.user_id
  ),
  ranked AS (
    SELECT
      ROW_NUMBER() OVER (
        ORDER BY
          d.total_points DESC,
          d.last_completed_at ASC,
          d.user_id ASC
      ) AS rank,
      COUNT(*) OVER () AS total_players,
      d.user_id,
      COALESCE(NULLIF(BTRIM(p.display_name), ''), 'AptiZaro Player') AS display_name,
      p.avatar_url,
      d.games_completed,
      d.total_points,
      d.last_completed_at,
      d.activity_date,
      'Asia/Kolkata'::TEXT AS streak_timezone,
      TRUE AS is_current_user,
      ta.accuracy_percent AS today_accuracy_percent
    FROM public.daily_leaderboard_entries AS d
    JOIN public.profiles AS p ON p.id = d.user_id
    LEFT JOIN today_accuracy AS ta ON ta.user_id = d.user_id
    WHERE d.activity_date = v_leaderboard_date
      AND d.games_completed > 0
  )
  SELECT
    r.rank,
    r.user_id,
    r.display_name,
    r.avatar_url,
    r.games_completed,
    r.total_points,
    r.last_completed_at,
    r.activity_date,
    r.streak_timezone,
    r.is_current_user,
    r.today_accuracy_percent,
    r.total_players
  FROM ranked AS r
  WHERE r.user_id = v_uid
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_daily_leaderboard_entry() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_daily_leaderboard_entry() TO authenticated;

-- Refresh PostgREST schema cache so the paginated RPC and total_players column are served immediately.
NOTIFY pgrst, 'reload schema';
