-- AptiZaro My Progress: self-reported game attempt history.
-- Client-submitted records are deliberately marked unverified and are never leaderboard-eligible.

CREATE TABLE IF NOT EXISTS public.game_attempts (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL CHECK (
    game_slug IN (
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
  status TEXT NOT NULL CHECK (status IN ('completed', 'expired', 'abandoned')),
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  duration_seconds INTEGER NOT NULL DEFAULT 360 CHECK (duration_seconds > 0),
  elapsed_seconds INTEGER NOT NULL CHECK (elapsed_seconds >= 0),
  total_score INTEGER NOT NULL DEFAULT 0 CHECK (total_score >= 0),
  correct_count INTEGER NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
  incorrect_count INTEGER NOT NULL DEFAULT 0 CHECK (incorrect_count >= 0),
  skipped_count INTEGER NOT NULL DEFAULT 0 CHECK (skipped_count >= 0),
  accuracy_percent NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (accuracy_percent >= 0 AND accuracy_percent <= 100),
  levels_completed INTEGER NOT NULL DEFAULT 0 CHECK (levels_completed >= 0),
  highest_level_reached INTEGER NOT NULL DEFAULT 1 CHECK (highest_level_reached >= 1),
  ranked_eligible_reported BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'verified', 'rejected')),
  leaderboard_eligible BOOLEAN NOT NULL DEFAULT FALSE CHECK (leaderboard_eligible = FALSE),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT game_attempts_answer_count_matches CHECK (
    correct_count + incorrect_count + skipped_count >= levels_completed
  )
);

CREATE INDEX IF NOT EXISTS game_attempts_user_ended_idx
  ON public.game_attempts (user_id, ended_at DESC);

CREATE INDEX IF NOT EXISTS game_attempts_user_game_ended_idx
  ON public.game_attempts (user_id, game_slug, ended_at DESC);

CREATE TABLE IF NOT EXISTS public.attempt_answers (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  attempt_id TEXT NOT NULL REFERENCES public.game_attempts(id) ON DELETE CASCADE,
  round_index INTEGER NOT NULL CHECK (round_index > 0),
  level_number INTEGER NOT NULL CHECK (level_number > 0),
  puzzle_id TEXT NOT NULL,
  difficulty_band TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('correct', 'incorrect', 'skipped')),
  selected_answer JSONB,
  correct_answer JSONB,
  question_snapshot JSONB NOT NULL,
  explanation TEXT NOT NULL DEFAULT '',
  points_awarded INTEGER NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
  elapsed_seconds INTEGER NOT NULL CHECK (elapsed_seconds >= 0),
  used_hint BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT attempt_answers_unique_round UNIQUE (attempt_id, round_index)
);

CREATE INDEX IF NOT EXISTS attempt_answers_attempt_round_idx
  ON public.attempt_answers (attempt_id, round_index);

ALTER TABLE public.game_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempt_answers ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.game_attempts FROM anon, authenticated;
REVOKE ALL ON TABLE public.attempt_answers FROM anon, authenticated;

GRANT SELECT, INSERT ON TABLE public.game_attempts TO authenticated;
GRANT SELECT, INSERT ON TABLE public.attempt_answers TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.attempt_answers_id_seq TO authenticated;

DROP POLICY IF EXISTS "Users can view their own game attempts" ON public.game_attempts;
CREATE POLICY "Users can view their own game attempts"
  ON public.game_attempts
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can create their own game attempts" ON public.game_attempts;
CREATE POLICY "Users can create their own game attempts"
  ON public.game_attempts
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND verification_status = 'unverified'
    AND leaderboard_eligible = FALSE
  );

DROP POLICY IF EXISTS "Users can view answers for their own attempts" ON public.attempt_answers;
CREATE POLICY "Users can view answers for their own attempts"
  ON public.attempt_answers
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.game_attempts AS attempt
      WHERE attempt.id = attempt_id
        AND attempt.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can add answers to their own attempts" ON public.attempt_answers;
CREATE POLICY "Users can add answers to their own attempts"
  ON public.attempt_answers
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.game_attempts AS attempt
      WHERE attempt.id = attempt_id
        AND attempt.user_id = (SELECT auth.uid())
    )
  );
