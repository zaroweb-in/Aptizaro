-- Support reliable checkpoint autosaving and explicit interrupted status on game_attempts.
-- Security invariants preserved:
--   * Users can only insert/update their own rows ((SELECT auth.uid()) = user_id).
--   * Client-submitted rows remain verification_status = 'unverified' and leaderboard_eligible = FALSE.
--   * Immutable fields (id, user_id, game_slug, started_at, duration_seconds, created_at) cannot be altered.
--   * Finalized rows ('completed', 'expired', 'abandoned') and verified rows cannot be reopened or modified by clients.
--   * Progress cannot regress (elapsed_seconds and total answered rounds are monotonic on client updates).
--   * Only the status column CHECK constraint is replaced; verification_status CHECK constraint is preserved.

ALTER TABLE public.game_attempts
  ADD COLUMN IF NOT EXISTS remaining_seconds INTEGER NOT NULL DEFAULT 0;

UPDATE public.game_attempts
SET remaining_seconds = GREATEST(0, duration_seconds - elapsed_seconds)
WHERE remaining_seconds = 0
  AND duration_seconds > elapsed_seconds;

DO $$
DECLARE
  constraint_name TEXT;
BEGIN
  -- Match only single-column CHECK constraints bound directly to the `status` column
  -- so `game_attempts_verification_status_check` and multi-column constraints are preserved.
  FOR constraint_name IN
    SELECT con.conname
    FROM pg_constraint AS con
    JOIN pg_class AS rel ON rel.oid = con.conrelid
    JOIN pg_namespace AS nsp ON nsp.oid = rel.relnamespace
    JOIN pg_attribute AS att
      ON att.attrelid = rel.oid
     AND con.conkey = ARRAY[att.attnum]
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'game_attempts'
      AND con.contype = 'c'
      AND att.attname = 'status'
  LOOP
    EXECUTE format('ALTER TABLE public.game_attempts DROP CONSTRAINT %I', constraint_name);
  END LOOP;
END
$$;

ALTER TABLE public.game_attempts
  DROP CONSTRAINT IF EXISTS game_attempts_remaining_seconds_check;

ALTER TABLE public.game_attempts
  ADD CONSTRAINT game_attempts_status_check CHECK (
    status IN ('completed', 'expired', 'abandoned', 'interrupted')
  );

ALTER TABLE public.game_attempts
  ADD CONSTRAINT game_attempts_remaining_seconds_check CHECK (
    remaining_seconds >= 0 AND remaining_seconds <= duration_seconds
  );

GRANT UPDATE ON TABLE public.game_attempts TO authenticated;

DROP POLICY IF EXISTS "Users can create their own game attempts" ON public.game_attempts;
CREATE POLICY "Users can create their own game attempts"
  ON public.game_attempts
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND status IN ('expired', 'abandoned', 'interrupted')
    AND verification_status = 'unverified'
    AND leaderboard_eligible = FALSE
  );

DROP POLICY IF EXISTS "Users can update their own unverified interrupted attempts" ON public.game_attempts;
CREATE POLICY "Users can update their own unverified interrupted attempts"
  ON public.game_attempts
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND status = 'interrupted'
    AND verification_status = 'unverified'
    AND leaderboard_eligible = FALSE
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND status IN ('expired', 'abandoned', 'interrupted')
    AND verification_status = 'unverified'
    AND leaderboard_eligible = FALSE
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
        AND attempt.verification_status = 'unverified'
        AND attempt.leaderboard_eligible = FALSE
        AND attempt.status IN ('interrupted', 'abandoned', 'expired')
        AND round_index <= (
          attempt.correct_count + attempt.incorrect_count + attempt.skipped_count
        )
    )
  );

CREATE OR REPLACE FUNCTION public.handle_game_attempt_checkpoint_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  old_total_answers INTEGER;
  new_total_answers INTEGER;
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Attempt ID cannot be modified';
    END IF;

    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Attempt owner cannot be modified';
    END IF;

    IF NEW.game_slug IS DISTINCT FROM OLD.game_slug THEN
      RAISE EXCEPTION 'Game slug cannot be modified';
    END IF;

    IF NEW.started_at IS DISTINCT FROM OLD.started_at THEN
      RAISE EXCEPTION 'Attempt start timestamp cannot be modified';
    END IF;

    IF NEW.duration_seconds IS DISTINCT FROM OLD.duration_seconds THEN
      RAISE EXCEPTION 'Attempt duration cannot be modified';
    END IF;

    IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Attempt creation timestamp cannot be modified';
    END IF;

    IF OLD.status IN ('expired', 'completed', 'abandoned') THEN
      RAISE EXCEPTION 'Finalized attempts cannot be modified';
    END IF;

    IF OLD.verification_status <> 'unverified' OR OLD.leaderboard_eligible = TRUE THEN
      RAISE EXCEPTION 'Verified or leaderboard-eligible attempts cannot be modified by clients';
    END IF;

    IF NEW.elapsed_seconds < OLD.elapsed_seconds THEN
      RAISE EXCEPTION 'Elapsed seconds cannot regress on checkpoint updates';
    END IF;

    old_total_answers := OLD.correct_count + OLD.incorrect_count + OLD.skipped_count;
    new_total_answers := NEW.correct_count + NEW.incorrect_count + NEW.skipped_count;
    IF new_total_answers < old_total_answers THEN
      RAISE EXCEPTION 'Recorded round count cannot regress on checkpoint updates';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_game_attempts_checkpoint_update ON public.game_attempts;
CREATE TRIGGER on_game_attempts_checkpoint_update
  BEFORE UPDATE ON public.game_attempts
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_game_attempt_checkpoint_update();
