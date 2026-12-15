-- AptiZaro Minimal User Game Progress Storage: one compact summary row per user per game.
-- Historical attempt/answer tables remain intact until an explicit future cleanup migration is approved.

CREATE TABLE IF NOT EXISTS public.user_game_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL CHECK (
    game_id IN (
      'motion-challenge',
      'geo-sudoku',
      'inductive-challenge',
      'grid-challenge',
      'switch-challenge',
      'tab-based-di',
      'tab-based-rc',
      'queens-challenge'
    )
  ),
  games_played INTEGER NOT NULL DEFAULT 0 CHECK (games_played >= 0),
  last_completion_time_seconds INTEGER CHECK (
    last_completion_time_seconds IS NULL OR last_completion_time_seconds >= 0
  ),
  last_played_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT user_game_stats_user_game_unique UNIQUE (user_id, game_id)
);

CREATE INDEX IF NOT EXISTS user_game_stats_user_last_played_idx
  ON public.user_game_stats (user_id, last_played_at DESC);

ALTER TABLE public.user_game_stats ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_game_stats FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id,
  user_id,
  game_id,
  games_played,
  last_completion_time_seconds,
  last_played_at,
  updated_at
) ON TABLE public.user_game_stats TO authenticated;

DROP POLICY IF EXISTS "Users can view their own game stats" ON public.user_game_stats;
CREATE POLICY "Users can view their own game stats"
  ON public.user_game_stats
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE TABLE IF NOT EXISTS public.user_game_stat_tokens (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL CHECK (
    game_id IN (
      'motion-challenge',
      'geo-sudoku',
      'inductive-challenge',
      'grid-challenge',
      'switch-challenge',
      'tab-based-di',
      'tab-based-rc',
      'queens-challenge'
    )
  ),
  round_token TEXT NOT NULL CHECK (
    char_length(btrim(round_token)) > 0 AND char_length(round_token) <= 256
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, game_id, round_token)
);

ALTER TABLE public.user_game_stat_tokens ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_game_stat_tokens FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.record_completed_game_stat(TEXT, INTEGER, TEXT);
DROP FUNCTION IF EXISTS public.record_completed_game_stat(TEXT, TEXT, INTEGER, TIMESTAMPTZ);
CREATE OR REPLACE FUNCTION public.record_completed_game_stat(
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
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
  v_recorded_at TIMESTAMPTZ := clock_timestamp();
  v_token TEXT := NULLIF(BTRIM(COALESCE(p_round_token, '')), '');
  v_inserted_token TEXT;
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
  ON CONFLICT (user_id, game_id, round_token) DO NOTHING
  RETURNING round_token INTO v_inserted_token;

  IF v_inserted_token IS NOT NULL THEN
    INSERT INTO public.user_game_stats (
      user_id,
      game_id,
      games_played,
      last_completion_time_seconds,
      last_played_at,
      updated_at
    )
    VALUES (
      v_uid,
      p_game_id,
      1,
      p_completion_time_seconds,
      v_recorded_at,
      clock_timestamp()
    )
    ON CONFLICT (user_id, game_id) DO UPDATE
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
      updated_at = GREATEST(public.user_game_stats.updated_at, clock_timestamp());
  END IF;

  RETURN QUERY
  SELECT
    s.id,
    s.user_id,
    s.game_id,
    s.games_played,
    s.last_completion_time_seconds,
    s.last_played_at,
    s.updated_at
  FROM public.user_game_stats AS s
  WHERE s.user_id = v_uid
    AND s.game_id = p_game_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_completed_game_stat(TEXT, TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_completed_game_stat(TEXT, TEXT, INTEGER) TO authenticated;
