-- Forward-only additive migration: distinguish automatic default avatars from manual selections and Google photos.
-- Preserves all existing profiles, user progress, streaks, game attempts, and RLS policies.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_source TEXT NOT NULL DEFAULT 'default';

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_avatar_source_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_avatar_source_check
  CHECK (avatar_source IN ('default', 'custom', 'google'));

GRANT UPDATE (avatar_source) ON TABLE public.profiles TO authenticated;

-- Mark existing HTTPS photo URLs as 'google'; leave NULL or legacy built-in defaults as 'default'
-- so existing Google OAuth users can be synchronized automatically on next sign-in unless they
-- explicitly choose a custom built-in avatar.
UPDATE public.profiles
SET avatar_source = 'google'
WHERE avatar_url ~* '^https://'
  AND avatar_source = 'default';

-- Update handle_new_user() so new Google OAuth sign-ups automatically record avatar_source = 'google'.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_display_name TEXT;
  v_avatar_url TEXT;
  v_avatar_source TEXT;
BEGIN
  v_display_name := NULLIF(
    BTRIM(
      COALESCE(
        NEW.raw_user_meta_data ->> 'display_name',
        NEW.raw_user_meta_data ->> 'full_name',
        NEW.raw_user_meta_data ->> 'name',
        ''
      )
    ),
    ''
  );

  v_avatar_url := NULLIF(
    BTRIM(
      COALESCE(
        NEW.raw_user_meta_data ->> 'avatar_url',
        NEW.raw_user_meta_data ->> 'picture',
        ''
      )
    ),
    ''
  );

  v_avatar_source := CASE
    WHEN v_avatar_url IS NOT NULL AND v_avatar_url ~* '^https://' THEN 'google'
    ELSE 'default'
  END;

  INSERT INTO public.profiles (id, display_name, avatar_url, avatar_source)
  VALUES (NEW.id, v_display_name, v_avatar_url, v_avatar_source)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
