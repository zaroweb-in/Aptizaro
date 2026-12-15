-- Fix PostgreSQL PL/pgSQL 42702 ("column reference user_id is ambiguous") in record_completed_game_stat.
-- Replacing ON CONFLICT column lists with explicit constraint names prevents collision with RETURNS TABLE OUT parameters.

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
  ON CONFLICT ON CONSTRAINT user_game_stat_tokens_pkey DO NOTHING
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
