-- AptiZaro Daily Streak System
-- Extends public.profiles (overall streak + timezone) and public.user_game_stats (per-game streak)
-- and updates public.record_completed_game_stat to atomically compute server-side streaks.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS current_streak INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS longest_streak INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_activity_date DATE,
  ADD COLUMN IF NOT EXISTS streak_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_current_streak_non_negative'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_current_streak_non_negative CHECK (current_streak >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_longest_streak_valid'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_longest_streak_valid CHECK (longest_streak >= current_streak);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_streak_timezone_non_empty'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_streak_timezone_non_empty CHECK (
        char_length(btrim(streak_timezone)) > 0 AND char_length(streak_timezone) <= 100
      );
  END IF;
END
$$;

ALTER TABLE public.user_game_stats
  ADD COLUMN IF NOT EXISTS current_streak INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS longest_streak INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_activity_date DATE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.user_game_stats'::regclass
      AND conname = 'user_game_stats_current_streak_non_negative'
  ) THEN
    ALTER TABLE public.user_game_stats
      ADD CONSTRAINT user_game_stats_current_streak_non_negative CHECK (current_streak >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.user_game_stats'::regclass
      AND conname = 'user_game_stats_longest_streak_valid'
  ) THEN
    ALTER TABLE public.user_game_stats
      ADD CONSTRAINT user_game_stats_longest_streak_valid CHECK (longest_streak >= current_streak);
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS user_game_stats_user_streak_idx
  ON public.user_game_stats (user_id, current_streak DESC, last_activity_date DESC);

-- Re-affirm least-privilege table & column grants so browser clients cannot alter streak columns directly.
REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
REVOKE UPDATE (
  id,
  current_streak,
  longest_streak,
  last_activity_date,
  streak_timezone,
  created_at,
  updated_at
) ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (display_name, avatar_url) ON TABLE public.profiles TO authenticated;

REVOKE ALL ON TABLE public.user_game_stats FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id,
  user_id,
  game_id,
  games_played,
  last_completion_time_seconds,
  last_played_at,
  updated_at,
  current_streak,
  longest_streak,
  last_activity_date
) ON TABLE public.user_game_stats TO authenticated;

REVOKE ALL ON TABLE public.user_game_stat_tokens FROM PUBLIC, anon, authenticated;

-- Update return table shape while preserving the exact input signature (TEXT, TEXT, INTEGER).
DROP FUNCTION IF EXISTS public.record_completed_game_stat(TEXT, TEXT, INTEGER);

CREATE FUNCTION public.record_completed_game_stat(
  p_game_id TEXT,
  p_round_token TEXT,
  p_completion_time_seconds INTEGER DEFAULT NULL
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

  v_raw_tz TEXT;
  v_effective_tz TEXT := 'Asia/Kolkata';
  v_activity_date DATE;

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

  -- Compute authoritative timestamp & local date after acquiring the per-user lock so serialized
  -- concurrent completions cannot observe out-of-order timestamps across midnight boundaries.
  v_recorded_at := clock_timestamp();
  v_activity_date := (v_recorded_at AT TIME ZONE v_effective_tz)::DATE;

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
    -- 1. Evaluate overall AptiZaro streak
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
      -- Timezone shift placed local date earlier than recorded last_activity_date: preserve history without erasing streak.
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

    -- 2. Evaluate individual game streak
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

REVOKE ALL ON FUNCTION public.record_completed_game_stat(TEXT, TEXT, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_completed_game_stat(TEXT, TEXT, INTEGER) TO authenticated;
