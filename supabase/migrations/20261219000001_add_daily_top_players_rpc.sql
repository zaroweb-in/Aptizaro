-- Forward-only migration: add read-only public Home page RPC returning today's and yesterday's
-- top 3 daily leaderboard players in the shared Asia/Kolkata calendar day.
--
-- Safety & data preservation:
-- - Does NOT modify or delete any existing tables, rows, policies, or existing RPCs.
-- - Reuses public.daily_leaderboard_entries and public.profiles.
-- - Uses the exact same points-first deterministic ranking rule:
--     1. total_points DESC
--     2. last_completed_at ASC
--     3. user_id ASC
-- - Exposes only public leaderboard display fields (no email or private metadata).

DROP FUNCTION IF EXISTS public.get_daily_top_players();

CREATE FUNCTION public.get_daily_top_players()
RETURNS TABLE (
  period TEXT,
  rank BIGINT,
  user_id UUID,
  display_name TEXT,
  avatar_url TEXT,
  games_completed INTEGER,
  total_points INTEGER,
  last_completed_at TIMESTAMPTZ,
  activity_date DATE,
  is_current_user BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
  v_today DATE := (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::DATE;
  v_yesterday DATE := v_today - 1;
BEGIN
  RETURN QUERY
  WITH today_top AS (
    SELECT
      'today'::TEXT AS period,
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
      (v_uid IS NOT NULL AND d.user_id = v_uid) AS is_current_user
    FROM public.daily_leaderboard_entries AS d
    JOIN public.profiles AS p ON p.id = d.user_id
    WHERE d.activity_date = v_today
      AND d.games_completed > 0
    ORDER BY
      d.total_points DESC,
      d.last_completed_at ASC,
      d.user_id ASC
    LIMIT 3
  ),
  yesterday_top AS (
    SELECT
      'yesterday'::TEXT AS period,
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
      (v_uid IS NOT NULL AND d.user_id = v_uid) AS is_current_user
    FROM public.daily_leaderboard_entries AS d
    JOIN public.profiles AS p ON p.id = d.user_id
    WHERE d.activity_date = v_yesterday
      AND d.games_completed > 0
    ORDER BY
      d.total_points DESC,
      d.last_completed_at ASC,
      d.user_id ASC
    LIMIT 3
  )
  SELECT * FROM today_top
  UNION ALL
  SELECT * FROM yesterday_top
  ORDER BY period ASC, rank ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_daily_top_players() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_daily_top_players() TO anon, authenticated;
