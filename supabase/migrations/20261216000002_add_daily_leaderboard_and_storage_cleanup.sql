-- AptiZaro Daily Leaderboard (Shared Asia/Kolkata Day)
-- Preserves ALL existing user data (profiles, user_game_stats, user_game_stat_tokens, game_attempts, attempt_answers).
-- No records, tokens, attempts, or answers are deleted or truncated by this migration.
--
-- 1. Adds compact daily aggregate table `public.daily_leaderboard_entries` (1 row per user per Asia/Kolkata day).
-- 2. Extends `public.record_completed_game_stat` with client-reported `p_points_earned DEFAULT 0` and sanity bounds.
--    Personal streaks use each user's validated `profiles.streak_timezone`; the shared daily leaderboard uses `Asia/Kolkata`.
-- 3. Adds `public.get_daily_leaderboard(INTEGER)` RPC ranked deterministically for today's Asia/Kolkata date.
--
-- Note on trust model: `p_points_earned` and completion triggers originate from authenticated browser sessions.
-- Bounds checks reject negative or extreme values only; scores are client-reported (unverified) until a future
-- server-side game validation architecture is implemented.

CREATE TABLE IF NOT EXISTS public.daily_leaderboard_entries (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_date DATE NOT NULL,
  games_completed INTEGER NOT NULL DEFAULT 0 CHECK (games_completed >= 0),
  total_points INTEGER NOT NULL DEFAULT 0 CHECK (total_points >= 0),
  last_completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, activity_date)
);

CREATE INDEX IF NOT EXISTS daily_leaderboard_date_rank_idx
  ON public.daily_leaderboard_entries (
    activity_date,
    games_completed DESC,
    total_points DESC,
    last_completed_at ASC,
    user_id ASC
  );

ALTER TABLE public.daily_leaderboard_entries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.daily_leaderboard_entries FROM PUBLIC, anon, authenticated;

-- Extend record_completed_game_stat with optional p_points_earned DEFAULT 0.
-- Dropping both 3-arg and 4-arg signatures before creating the single 4-arg DEFAULT 0 function prevents ambiguous overloads.
DROP FUNCTION IF EXISTS public.record_completed_game_stat(TEXT, TEXT, INTEGER);
DROP FUNCTION IF EXISTS public.record_completed_game_stat(TEXT, TEXT, INTEGER, INTEGER);

CREATE FUNCTION public.record_completed_game_stat(
  p_game_id TEXT,
  p_round_token TEXT,
  p_completion_time_seconds INTEGER DEFAULT NULL,
  p_points_earned INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  game_id TEXT,
  games_played INTEGER,
  last_completion_time_seconds INTEGER,
  last_played_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  current_streak INTEGER,
  longest_streak INTEGER,
  last_activity_date DATE,
  overall_current_streak INTEGER,
  overall_longest_streak INTEGER,
  overall_last_activity_date DATE,
  overall_streak_extended BOOLEAN,
  game_streak_extended BOOLEAN,
  streak_activity_date DATE
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
  v_recorded_at TIMESTAMPTZ;
  v_token TEXT := NULLIF(BTRIM(COALESCE(p_round_token, '')), '');
  v_inserted_token TEXT;
  v_points INTEGER := COALESCE(p_points_earned, 0);
  v_max_points INTEGER := 2500;

  v_raw_tz TEXT;
  v_effective_tz TEXT := 'Asia/Kolkata';
  v_activity_date DATE;
  v_leaderboard_date DATE;

  v_prev_overall_current INTEGER := 0;
  v_prev_overall_longest INTEGER := 0;
  v_prev_overall_date DATE := NULL;
  v_next_overall_current INTEGER := 0;
  v_next_overall_longest INTEGER := 0;
  v_next_overall_date DATE := NULL;
  v_overall_extended BOOLEAN := FALSE;

  v_prev_game_current INTEGER := 0;
  v_prev_game_longest INTEGER := 0;
  v_prev_game_date DATE := NULL;
  v_next_game_current INTEGER := 0;
  v_next_game_longest INTEGER := 0;
  v_next_game_date DATE := NULL;
  v_game_extended BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_game_id IS NULL OR p_game_id NOT IN (
    'motion-challenge',
    'geo-sudoku',
    'inductive-challenge',
    'grid-challenge',
    'switch-challenge',
    'tab-based-di',
    'tab-based-rc',
    'queens-challenge'
  ) THEN
    RAISE EXCEPTION 'Unsupported game_id: %', COALESCE(p_game_id, '<null>');
  END IF;

  IF v_token IS NULL THEN
    RAISE EXCEPTION 'A non-empty round token is required';
  END IF;

  IF char_length(v_token) > 256 THEN
    RAISE EXCEPTION 'Round token exceeds maximum length of 256 characters';
  END IF;

  IF p_completion_time_seconds IS NOT NULL THEN
    IF p_completion_time_seconds < 0 OR p_completion_time_seconds > 86400 THEN
      RAISE EXCEPTION 'Completion time out of valid bounds';
    END IF;

    IF p_game_id IN ('motion-challenge', 'geo-sudoku', 'grid-challenge', 'switch-challenge')
       AND p_completion_time_seconds > 360 THEN
      RAISE EXCEPTION 'Timed round completion time exceeds 360 seconds';
    END IF;
  END IF;

  -- Sanity bounds derived from each engine's round timing and scoring constants
  -- (does not constitute server-side replay verification).
  IF p_game_id = 'queens-challenge' THEN
    v_max_points := 10;
  ELSIF p_game_id = 'grid-challenge' THEN
    v_max_points := 500;
  ELSIF p_game_id = 'motion-challenge' THEN
    v_max_points := 7710;
  ELSIF p_game_id = 'geo-sudoku' THEN
    v_max_points := 5140;
  ELSIF p_game_id = 'switch-challenge' THEN
    v_max_points := 4500;
  ELSE
    v_max_points := 1000;
  END IF;

  IF v_points < 0 OR v_points > v_max_points THEN
    RAISE EXCEPTION 'Points out of valid bounds';
  END IF;

  -- Ensure profile row exists and serialize concurrent completions per user via row lock.
  INSERT INTO public.profiles (id)
  VALUES (v_uid)
  ON CONFLICT ON CONSTRAINT profiles_pkey DO NOTHING;

  SELECT
    COALESCE(p.current_streak, 0),
    COALESCE(p.longest_streak, 0),
    p.last_activity_date,
    p.streak_timezone
  INTO
    v_prev_overall_current,
    v_prev_overall_longest,
    v_prev_overall_date,
    v_raw_tz
  FROM public.profiles AS p
  WHERE p.id = v_uid
  FOR UPDATE;

  IF v_raw_tz IS NOT NULL AND EXISTS (
    SELECT 1 FROM pg_catalog.pg_timezone_names AS tz WHERE tz.name = v_raw_tz
  ) THEN
    v_effective_tz := v_raw_tz;
  ELSE
    v_effective_tz := 'Asia/Kolkata';
  END IF;

  v_recorded_at := clock_timestamp();

  -- Separate date calculations:
  -- 1. Personal streaks evaluate against the user's validated personal streak_timezone.
  -- 2. Shared daily leaderboard evaluates against one fixed timezone ('Asia/Kolkata') for all users.
  v_activity_date := (v_recorded_at AT TIME ZONE v_effective_tz)::DATE;
  v_leaderboard_date := (v_recorded_at AT TIME ZONE 'Asia/Kolkata')::DATE;

  INSERT INTO public.user_game_stat_tokens (
    user_id,
    game_id,
    round_token
  )
  VALUES (
    v_uid,
    p_game_id,
    v_token
  )
  ON CONFLICT ON CONSTRAINT user_game_stat_tokens_pkey DO NOTHING
  RETURNING round_token INTO v_inserted_token;

  IF v_inserted_token IS NOT NULL THEN
    -- 1. Overall personal streak update (uses v_activity_date)
    IF v_prev_overall_date IS NULL THEN
      v_next_overall_current := 1;
      v_next_overall_date := v_activity_date;
      v_overall_extended := TRUE;
    ELSIF v_activity_date = v_prev_overall_date THEN
      v_next_overall_current := GREATEST(1, v_prev_overall_current);
      v_next_overall_date := v_prev_overall_date;
      v_overall_extended := FALSE;
    ELSIF v_activity_date = v_prev_overall_date + 1 THEN
      v_next_overall_current := GREATEST(0, v_prev_overall_current) + 1;
      v_next_overall_date := v_activity_date;
      v_overall_extended := TRUE;
    ELSIF v_activity_date > v_prev_overall_date + 1 THEN
      v_next_overall_current := 1;
      v_next_overall_date := v_activity_date;
      v_overall_extended := TRUE;
    ELSE
      v_next_overall_current := v_prev_overall_current;
      v_next_overall_date := v_prev_overall_date;
      v_overall_extended := FALSE;
    END IF;

    v_next_overall_longest := GREATEST(v_prev_overall_longest, v_next_overall_current);

    UPDATE public.profiles AS p
    SET
      current_streak = v_next_overall_current,
      longest_streak = v_next_overall_longest,
      last_activity_date = v_next_overall_date
    WHERE p.id = v_uid;

    -- 2. Individual game streak update (uses v_activity_date)
    SELECT
      COALESCE(gs.current_streak, 0),
      COALESCE(gs.longest_streak, 0),
      gs.last_activity_date
    INTO
      v_prev_game_current,
      v_prev_game_longest,
      v_prev_game_date
    FROM public.user_game_stats AS gs
    WHERE gs.user_id = v_uid
      AND gs.game_id = p_game_id;

    IF NOT FOUND OR v_prev_game_date IS NULL THEN
      v_next_game_current := 1;
      v_next_game_date := v_activity_date;
      v_game_extended := TRUE;
      IF NOT FOUND THEN
        v_prev_game_longest := 0;
      END IF;
    ELSIF v_activity_date = v_prev_game_date THEN
      v_next_game_current := GREATEST(1, v_prev_game_current);
      v_next_game_date := v_prev_game_date;
      v_game_extended := FALSE;
    ELSIF v_activity_date = v_prev_game_date + 1 THEN
      v_next_game_current := GREATEST(0, v_prev_game_current) + 1;
      v_next_game_date := v_activity_date;
      v_game_extended := TRUE;
    ELSIF v_activity_date > v_prev_game_date + 1 THEN
      v_next_game_current := 1;
      v_next_game_date := v_activity_date;
      v_game_extended := TRUE;
    ELSE
      v_next_game_current := v_prev_game_current;
      v_next_game_date := v_prev_game_date;
      v_game_extended := FALSE;
    END IF;

    v_next_game_longest := GREATEST(v_prev_game_longest, v_next_game_current);

    INSERT INTO public.user_game_stats (
      user_id,
      game_id,
      games_played,
      last_completion_time_seconds,
      last_played_at,
      updated_at,
      current_streak,
      longest_streak,
      last_activity_date
    )
    VALUES (
      v_uid,
      p_game_id,
      1,
      p_completion_time_seconds,
      v_recorded_at,
      clock_timestamp(),
      v_next_game_current,
      v_next_game_longest,
      v_next_game_date
    )
    ON CONFLICT ON CONSTRAINT user_game_stats_user_game_unique DO UPDATE
    SET
      games_played = public.user_game_stats.games_played + 1,
      last_completion_time_seconds = CASE
        WHEN v_recorded_at >= public.user_game_stats.last_played_at
        THEN EXCLUDED.last_completion_time_seconds
        ELSE public.user_game_stats.last_completion_time_seconds
      END,
      last_played_at = CASE
        WHEN v_recorded_at >= public.user_game_stats.last_played_at
        THEN EXCLUDED.last_played_at
        ELSE public.user_game_stats.last_played_at
      END,
      updated_at = GREATEST(public.user_game_stats.updated_at, clock_timestamp()),
      current_streak = v_next_game_current,
      longest_streak = v_next_game_longest,
      last_activity_date = v_next_game_date;

    -- 3. Upsert compact shared daily leaderboard aggregate (uses fixed Asia/Kolkata v_leaderboard_date)
    INSERT INTO public.daily_leaderboard_entries (
      user_id,
      activity_date,
      games_completed,
      total_points,
      last_completed_at,
      updated_at
    )
    VALUES (
      v_uid,
      v_leaderboard_date,
      1,
      v_points,
      v_recorded_at,
      clock_timestamp()
    )
    ON CONFLICT ON CONSTRAINT daily_leaderboard_entries_pkey DO UPDATE
    SET
      games_completed = public.daily_leaderboard_entries.games_completed + 1,
      total_points = public.daily_leaderboard_entries.total_points + EXCLUDED.total_points,
      last_completed_at = GREATEST(
        public.daily_leaderboard_entries.last_completed_at,
        EXCLUDED.last_completed_at
      ),
      updated_at = GREATEST(public.daily_leaderboard_entries.updated_at, clock_timestamp());
  ELSE
    v_next_overall_current := v_prev_overall_current;
    v_next_overall_longest := v_prev_overall_longest;
    v_next_overall_date := v_prev_overall_date;
    v_overall_extended := FALSE;
    v_game_extended := FALSE;
  END IF;

  RETURN QUERY
  SELECT
    s.id,
    s.user_id,
    s.game_id,
    s.games_played,
    s.last_completion_time_seconds,
    s.last_played_at,
    s.updated_at,
    s.current_streak,
    s.longest_streak,
    s.last_activity_date,
    v_next_overall_current,
    v_next_overall_longest,
    v_next_overall_date,
    v_overall_extended,
    v_game_extended,
    v_activity_date
  FROM public.user_game_stats AS s
  WHERE s.user_id = v_uid
    AND s.game_id = p_game_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_completed_game_stat(TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_completed_game_stat(TEXT, TEXT, INTEGER, INTEGER) TO authenticated;

-- Shared Daily Leaderboard RPC for TODAY (Asia/Kolkata midnight reset for all users)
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
        d.games_completed DESC,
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
    d.games_completed DESC,
    d.total_points DESC,
    d.last_completed_at ASC,
    d.user_id ASC
  LIMIT v_safe_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.get_daily_leaderboard(INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_daily_leaderboard(INTEGER) TO authenticated;
