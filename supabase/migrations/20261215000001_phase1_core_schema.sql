-- =============================================================================
-- EduExam.ai — Phase 1 Core Schema, RLS, Atomic Daily Quotas & Cost Cap RPCs
-- Timezone standard: Asia/Ho_Chi_Minh (00:00 daily reset without cron)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Timezone helpers (Vietnam UTC+7)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.vn_today()
RETURNS date
LANGUAGE sql
STABLE
AS $$
  SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
$$;

CREATE OR REPLACE FUNCTION public.vn_month_key()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM');
$$;

CREATE OR REPLACE FUNCTION public.canonicalize_email(p_email text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_lower text;
  v_local text;
  v_domain text;
BEGIN
  IF p_email IS NULL OR position('@' IN p_email) = 0 THEN
    RETURN lower(coalesce(p_email, ''));
  END IF;
  v_lower := lower(trim(p_email));
  v_local := split_part(v_lower, '@', 1);
  v_domain := split_part(v_lower, '@', 2);

  IF v_domain IN ('gmail.com', 'googlemail.com') THEN
    v_local := split_part(v_local, '+', 1);
    v_local := replace(v_local, '.', '');
    v_domain := 'gmail.com';
  END IF;

  RETURN v_local || '@' || v_domain;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Profiles & Anti-Privilege-Escalation
-- -----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  canonical_email text,
  full_name text,
  role text NOT NULL DEFAULT 'teacher' CHECK (role IN ('teacher', 'admin')),
  is_banned boolean NOT NULL DEFAULT false,
  student_data_consent_at timestamptz,
  referral_code text UNIQUE NOT NULL DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  referred_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_banned = false
  );
$$;

-- Block clients from modifying privileged columns (role, is_banned, canonical_email, etc.)
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'FORBIDDEN_ROLE_CHANGE: Cannot modify role from client';
    END IF;
    IF NEW.is_banned IS DISTINCT FROM OLD.is_banned THEN
      RAISE EXCEPTION 'FORBIDDEN_BAN_CHANGE: Cannot modify is_banned from client';
    END IF;
    IF NEW.canonical_email IS DISTINCT FROM OLD.canonical_email THEN
      RAISE EXCEPTION 'FORBIDDEN_EMAIL_CHANGE: Cannot modify canonical_email from client';
    END IF;
    IF NEW.referral_code IS DISTINCT FROM OLD.referral_code THEN
      RAISE EXCEPTION 'FORBIDDEN_REFERRAL_CODE_CHANGE';
    END IF;
    IF NEW.referred_by IS DISTINCT FROM OLD.referred_by THEN
      RAISE EXCEPTION 'FORBIDDEN_REFERRED_BY_CHANGE';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_no_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- Auto-create profile when user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, canonical_email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    public.canonicalize_email(NEW.email),
    coalesce(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    'teacher'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- 3. System Settings, Daily Quotas, Usage Ledger & Hard Cost Caps
-- -----------------------------------------------------------------------------
CREATE TABLE public.system_settings (
  id text PRIMARY KEY DEFAULT 'global' CHECK (id = 'global'),
  daily_quotas jsonb NOT NULL DEFAULT '{"exam":5,"worksheet":10,"lesson_plan":8,"regenerate_question":20,"extract_file":3}'::jsonb,
  newbie_quotas jsonb NOT NULL DEFAULT '{"exam":2,"worksheet":4,"lesson_plan":3,"regenerate_question":8,"extract_file":1}'::jsonb,
  emergency_quota_multiplier numeric(4,2) NOT NULL DEFAULT 1.00 CHECK (emergency_quota_multiplier >= 0 AND emergency_quota_multiplier <= 2.00),
  feature_flags jsonb NOT NULL DEFAULT '{"ff_ai_exam":true,"ff_ai_worksheet_lesson":true,"ff_file_ingestion":true,"ff_classrooms":true,"ff_referral":true}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.system_settings (id) VALUES ('global') ON CONFLICT (id) DO NOTHING;

CREATE TABLE public.daily_usage_buckets (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quota_date date NOT NULL,
  action text NOT NULL CHECK (action IN ('exam', 'worksheet', 'lesson_plan', 'regenerate_question', 'extract_file')),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  reserved_count integer NOT NULL DEFAULT 0 CHECK (reserved_count >= 0),
  bonus_count integer NOT NULL DEFAULT 0 CHECK (bonus_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, quota_date, action)
);

CREATE TABLE public.cost_buckets (
  scope text NOT NULL CHECK (scope IN ('daily', 'monthly')),
  period_key text NOT NULL,
  committed_usd numeric(12,6) NOT NULL DEFAULT 0 CHECK (committed_usd >= 0),
  reserved_usd numeric(12,6) NOT NULL DEFAULT 0 CHECK (reserved_usd >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (scope, period_key)
);

CREATE TABLE public.usage_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text UNIQUE NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quota_date date NOT NULL,
  month_key text NOT NULL,
  action text NOT NULL CHECK (action IN ('exam', 'worksheet', 'lesson_plan', 'regenerate_question', 'extract_file')),
  units integer NOT NULL DEFAULT 1 CHECK (units > 0),
  status text NOT NULL CHECK (status IN ('reserved', 'committed', 'refunded')),
  estimated_cost_usd numeric(12,6) NOT NULL DEFAULT 0 CHECK (estimated_cost_usd >= 0),
  actual_cost_usd numeric(12,6) CHECK (actual_cost_usd IS NULL OR actual_cost_usd >= 0),
  expires_at timestamptz NOT NULL,
  refund_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_usage_ledger_reserved_expires ON public.usage_ledger (status, expires_at) WHERE status = 'reserved';
CREATE INDEX idx_usage_ledger_user_date ON public.usage_ledger (user_id, quota_date);

CREATE TABLE public.admin_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type text NOT NULL CHECK (alert_type IN ('budget_80_pct', 'budget_100_pct', 'high_error_rate', 'abuse_suspected')),
  period_key text NOT NULL,
  message text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  acknowledged boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (alert_type, period_key)
);

CREATE TABLE public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referee_id uuid UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referee_ip_hash text,
  device_fingerprint_hash text,
  reward_month_key text,
  bonus_units integer NOT NULL DEFAULT 0 CHECK (bonus_units >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'rewarded', 'rejected')),
  reject_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  rewarded_at timestamptz,
  CHECK (referrer_id <> referee_id)
);

-- -----------------------------------------------------------------------------
-- 4. Documents, Question Bank, Shared Pure-Spec Cache & Teacher Files
-- -----------------------------------------------------------------------------
CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  doc_type text NOT NULL CHECK (doc_type IN ('exam', 'worksheet', 'lesson_plan')),
  title text NOT NULL,
  subject text NOT NULL,
  grade text NOT NULL,
  curriculum text NOT NULL DEFAULT 'GDPT 2018',
  book_series text,
  tags text[] NOT NULL DEFAULT '{}',
  has_attachments boolean NOT NULL DEFAULT false,
  has_pasted_context boolean NOT NULL DEFAULT false,
  has_classroom_data boolean NOT NULL DEFAULT false,
  regeneration_count integer NOT NULL DEFAULT 0 CHECK (regeneration_count >= 0),
  content jsonb NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_documents_teacher_updated ON public.documents (teacher_id, updated_at DESC);

CREATE TABLE public.question_bank (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject text NOT NULL,
  grade text NOT NULL,
  question_type text NOT NULL,
  cognitive_level text CHECK (cognitive_level IN ('nhan_biet', 'thong_hieu', 'van_dung', 'van_dung_cao')),
  question_data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Shared cache ONLY for pure specs (no attachments, no pasted context, no classroom data)
CREATE TABLE public.spec_cache (
  spec_hash text PRIMARY KEY,
  doc_type text NOT NULL CHECK (doc_type IN ('exam', 'worksheet', 'lesson_plan')),
  has_attachments boolean NOT NULL DEFAULT false CHECK (has_attachments = false),
  has_pasted_context boolean NOT NULL DEFAULT false CHECK (has_pasted_context = false),
  has_classroom_data boolean NOT NULL DEFAULT false CHECK (has_classroom_data = false),
  normalized_spec jsonb NOT NULL,
  content jsonb NOT NULL,
  hit_count integer NOT NULL DEFAULT 1,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.teacher_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  original_filename text NOT NULL,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  sha256 text NOT NULL,
  status text NOT NULL DEFAULT 'temp_uploaded' CHECK (status IN ('temp_uploaded', 'extracted', 'saved', 'deleted')),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 5. Classrooms & Strict Student PII Separation
-- -----------------------------------------------------------------------------
CREATE TABLE public.classrooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  grade text NOT NULL,
  subject text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Pseudonym table: contains ZERO student PII (safe for aggregation / LLM context)
CREATE TABLE public.student_pseudonyms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  anon_code text NOT NULL,
  ability_group text CHECK (ability_group IN ('yeu', 'trung_binh', 'kha', 'gioi')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (classroom_id, anon_code)
);

-- Separated PII table: NEVER joined in LLM context views/functions
CREATE TABLE public.student_identities (
  student_id uuid PRIMARY KEY REFERENCES public.student_pseudonyms(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text,
  birth_year integer,
  real_student_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  join_code text NOT NULL UNIQUE,
  title text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_id uuid REFERENCES public.student_pseudonyms(id) ON DELETE SET NULL,
  score numeric(6,2) NOT NULL DEFAULT 0,
  max_score numeric(6,2) NOT NULL DEFAULT 0,
  tab_switches integer NOT NULL DEFAULT 0,
  topic_scores jsonb NOT NULL DEFAULT '{}'::jsonb,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 6. Observability Logs & Content Accuracy Reports
-- -----------------------------------------------------------------------------
CREATE TABLE public.ai_generation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id text NOT NULL,
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  document_type text NOT NULL,
  prompt_version text NOT NULL,
  model text NOT NULL,
  latency_ms integer NOT NULL DEFAULT 0,
  ttft_ms integer,
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  estimated_cost_usd numeric(12,6) NOT NULL DEFAULT 0,
  schema_retry_count integer NOT NULL DEFAULT 0,
  schema_failed boolean NOT NULL DEFAULT false,
  cache_hit boolean NOT NULL DEFAULT false,
  status text NOT NULL CHECK (status IN ('success', 'failed')),
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.question_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  document_id uuid REFERENCES public.documents(id) ON DELETE SET NULL,
  question_id text NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 7. Single Safe LLM Classroom Context View & Function (Zero PII)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_classroom_llm_context AS
SELECT
  c.id AS classroom_id,
  c.teacher_id,
  c.grade,
  c.subject,
  sp.anon_code,
  sp.ability_group,
  COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'score', s.score,
        'max_score', s.max_score,
        'topic_scores', s.topic_scores
      )
    ) FILTER (WHERE s.id IS NOT NULL),
    '[]'::jsonb
  ) AS anonymized_results
FROM public.classrooms c
JOIN public.student_pseudonyms sp ON sp.classroom_id = c.id
LEFT JOIN public.submissions s ON s.student_id = sp.id
GROUP BY c.id, c.teacher_id, c.grade, c.subject, sp.id, sp.anon_code, sp.ability_group;

CREATE OR REPLACE FUNCTION public.get_classroom_llm_context(p_classroom_id uuid)
RETURNS TABLE (
  classroom_id uuid,
  grade text,
  subject text,
  anon_code text,
  ability_group text,
  anonymized_results jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    v.classroom_id,
    v.grade,
    v.subject,
    v.anon_code,
    v.ability_group,
    v.anonymized_results
  FROM public.v_classroom_llm_context v
  WHERE v.classroom_id = p_classroom_id
    AND (
      coalesce(auth.role(), '') = 'service_role'
      OR v.teacher_id = auth.uid()
    );
$$;

-- -----------------------------------------------------------------------------
-- 8. Row Level Security (Strict Teacher Isolation + Zero Client Privilege Mutation)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_usage_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_bank ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spec_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_pseudonyms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_generation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_reports ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY profiles_select_self_or_admin ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY profiles_update_self ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- System settings (admin read/update only; regular clients use RPC get_my_daily_quotas)
CREATE POLICY system_settings_admin_all ON public.system_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Daily usage buckets & ledger: read own only, NO client insert/update/delete
CREATE POLICY daily_usage_select_own ON public.daily_usage_buckets
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY usage_ledger_select_own ON public.usage_ledger
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- Cost buckets & admin alerts: admin read only
CREATE POLICY cost_buckets_admin_select ON public.cost_buckets
  FOR SELECT USING (public.is_admin());
CREATE POLICY admin_alerts_admin_all ON public.admin_alerts
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Referrals: read own only
CREATE POLICY referrals_select_own ON public.referrals
  FOR SELECT USING (auth.uid() = referrer_id OR auth.uid() = referee_id OR public.is_admin());

-- Documents, Question Bank, Teacher Files
CREATE POLICY documents_teacher_all ON public.documents
  FOR ALL USING (auth.uid() = teacher_id) WITH CHECK (auth.uid() = teacher_id);
CREATE POLICY question_bank_teacher_all ON public.question_bank
  FOR ALL USING (auth.uid() = teacher_id) WITH CHECK (auth.uid() = teacher_id);
CREATE POLICY teacher_files_teacher_all ON public.teacher_files
  FOR ALL USING (auth.uid() = teacher_id) WITH CHECK (auth.uid() = teacher_id);

-- Shared spec cache: admin read only (server reads/writes via service_role), NO client write
CREATE POLICY spec_cache_admin_select ON public.spec_cache
  FOR SELECT USING (public.is_admin());

-- Classrooms, Pseudonyms, Identities, Assignments, Submissions
CREATE POLICY classrooms_teacher_all ON public.classrooms
  FOR ALL USING (auth.uid() = teacher_id) WITH CHECK (auth.uid() = teacher_id);
CREATE POLICY student_pseudonyms_teacher_all ON public.student_pseudonyms
  FOR ALL USING (auth.uid() = teacher_id) WITH CHECK (auth.uid() = teacher_id);
CREATE POLICY student_identities_teacher_all ON public.student_identities
  FOR ALL USING (auth.uid() = teacher_id) WITH CHECK (auth.uid() = teacher_id);
CREATE POLICY assignments_teacher_all ON public.assignments
  FOR ALL USING (auth.uid() = teacher_id) WITH CHECK (auth.uid() = teacher_id);
CREATE POLICY submissions_teacher_all ON public.submissions
  FOR ALL USING (auth.uid() = teacher_id) WITH CHECK (auth.uid() = teacher_id);

-- Logs & Reports
CREATE POLICY ai_logs_select_own_or_admin ON public.ai_generation_logs
  FOR SELECT USING (auth.uid() = teacher_id OR public.is_admin());
CREATE POLICY question_reports_teacher_insert ON public.question_reports
  FOR INSERT WITH CHECK (auth.uid() = teacher_id);
CREATE POLICY question_reports_select_own_or_admin ON public.question_reports
  FOR SELECT USING (auth.uid() = teacher_id OR public.is_admin());
CREATE POLICY question_reports_admin_update ON public.question_reports
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- -----------------------------------------------------------------------------
-- 9. Atomic Reserve -> Commit / Refund RPCs (Anti-Race, 80%/100% Budget Caps)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reclaim_expired_reservations_locked()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row record;
  v_reclaimed integer := 0;
BEGIN
  FOR v_row IN
    SELECT id, user_id, quota_date, month_key, action, units, estimated_cost_usd
    FROM public.usage_ledger
    WHERE status = 'reserved' AND expires_at < now()
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.usage_ledger
    SET status = 'refunded',
        refund_reason = 'RESERVATION_EXPIRED',
        updated_at = now()
    WHERE id = v_row.id;

    UPDATE public.daily_usage_buckets
    SET reserved_count = GREATEST(0, reserved_count - v_row.units),
        updated_at = now()
    WHERE user_id = v_row.user_id
      AND quota_date = v_row.quota_date
      AND action = v_row.action;

    UPDATE public.cost_buckets
    SET reserved_usd = GREATEST(0, reserved_usd - v_row.estimated_cost_usd),
        updated_at = now()
    WHERE (scope = 'daily' AND period_key = v_row.quota_date::text)
       OR (scope = 'monthly' AND period_key = v_row.month_key);

    v_reclaimed := v_reclaimed + 1;
  END LOOP;

  RETURN v_reclaimed;
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_usage_and_budget(
  p_user_id uuid,
  p_action text,
  p_idempotency_key text,
  p_estimated_cost_usd numeric,
  p_daily_cost_cap_usd numeric,
  p_monthly_cost_cap_usd numeric,
  p_ttl_seconds integer DEFAULT 120
)
RETURNS TABLE (
  allowed boolean,
  reason text,
  already_processed boolean,
  ledger_id uuid,
  remaining_today integer,
  effective_limit integer,
  soft_cap_active boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_today date := public.vn_today();
  v_month text := public.vn_month_key();
  v_profile public.profiles%ROWTYPE;
  v_settings public.system_settings%ROWTYPE;
  v_existing public.usage_ledger%ROWTYPE;
  v_daily_cost numeric(12,6) := 0;
  v_monthly_cost numeric(12,6) := 0;
  v_soft_cap boolean := false;
  v_base_limit integer := 0;
  v_effective_limit integer := 0;
  v_bucket public.daily_usage_buckets%ROWTYPE;
  v_used_total integer := 0;
  v_new_ledger_id uuid;
  v_is_newbie boolean := false;
BEGIN
  IF p_idempotency_key IS NULL OR length(trim(p_idempotency_key)) = 0 THEN
    RAISE EXCEPTION 'INVALID_IDEMPOTENCY_KEY';
  END IF;
  IF p_estimated_cost_usd < 0 OR p_daily_cost_cap_usd <= 0 OR p_monthly_cost_cap_usd <= 0 THEN
    RAISE EXCEPTION 'INVALID_BUDGET_PARAMETERS';
  END IF;

  -- Serialize global cost + user quota check deterministically to prevent deadlocks & overspend
  -- Lock cost buckets first in deterministic order ('daily', then 'monthly')
  INSERT INTO public.cost_buckets (scope, period_key)
  VALUES ('daily', v_today::text), ('monthly', v_month)
  ON CONFLICT (scope, period_key) DO NOTHING;

  PERFORM 1 FROM public.cost_buckets
  WHERE (scope = 'daily' AND period_key = v_today::text)
     OR (scope = 'monthly' AND period_key = v_month)
  ORDER BY scope, period_key
  FOR UPDATE;

  -- Reclaim expired reservations while holding cost bucket locks
  PERFORM public.reclaim_expired_reservations_locked();

  -- Lock user profile
  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'PROFILE_NOT_FOUND', false, NULL::uuid, 0, 0, false;
    RETURN;
  END IF;

  IF v_profile.is_banned THEN
    RETURN QUERY SELECT false, 'ACCOUNT_BANNED', false, NULL::uuid, 0, 0, false;
    RETURN;
  END IF;

  -- Idempotency check AFTER profile lock
  SELECT * INTO v_existing FROM public.usage_ledger WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    SELECT * INTO v_bucket FROM public.daily_usage_buckets
    WHERE user_id = p_user_id AND quota_date = v_existing.quota_date AND action = v_existing.action;
    RETURN QUERY SELECT
      (v_existing.status <> 'refunded'),
      'IDEMPOTENT_REPLAY',
      true,
      v_existing.id,
      GREATEST(0, coalesce(v_bucket.bonus_count, 0) - coalesce(v_bucket.used_count + v_bucket.reserved_count, 0)),
      0,
      false;
    RETURN;
  END IF;

  -- Load settings
  SELECT * INTO v_settings FROM public.system_settings WHERE id = 'global';

  -- Compute current daily and monthly cost (committed + reserved)
  SELECT committed_usd + reserved_usd INTO v_daily_cost
  FROM public.cost_buckets WHERE scope = 'daily' AND period_key = v_today::text;

  SELECT committed_usd + reserved_usd INTO v_monthly_cost
  FROM public.cost_buckets WHERE scope = 'monthly' AND period_key = v_month;

  -- 100% hard cost cap check
  IF (v_daily_cost + p_estimated_cost_usd > p_daily_cost_cap_usd)
     OR (v_monthly_cost + p_estimated_cost_usd > p_monthly_cost_cap_usd) THEN
    INSERT INTO public.admin_alerts (alert_type, period_key, message, metadata)
    VALUES (
      'budget_100_pct',
      v_today::text,
      'Đạt trần chi phí cứng 100%, đã tạm dừng toàn bộ lượt sinh AI mới.',
      jsonb_build_object('daily_cost_usd', v_daily_cost, 'monthly_cost_usd', v_monthly_cost)
    )
    ON CONFLICT (alert_type, period_key) DO NOTHING;

    RETURN QUERY SELECT false, 'BUDGET_EXCEEDED', false, NULL::uuid, 0, 0, true;
    RETURN;
  END IF;

  -- 80% soft cap check -> halve quota + alert admin
  IF (v_daily_cost / p_daily_cost_cap_usd >= 0.80)
     OR (v_monthly_cost / p_monthly_cost_cap_usd >= 0.80) THEN
    v_soft_cap := true;
    INSERT INTO public.admin_alerts (alert_type, period_key, message, metadata)
    VALUES (
      'budget_80_pct',
      v_today::text,
      'Chi phí chạm mốc 80% ngân sách, đã tự động giảm 50% hạn mức ngày.',
      jsonb_build_object('daily_cost_usd', v_daily_cost, 'monthly_cost_usd', v_monthly_cost)
    )
    ON CONFLICT (alert_type, period_key) DO NOTHING;
  END IF;

  -- Determine user's base quota (24h newbie vs standard)
  v_is_newbie := (now() - v_profile.created_at) < interval '24 hours';
  IF v_is_newbie THEN
    v_base_limit := coalesce((v_settings.newbie_quotas ->> p_action)::integer, 0);
  ELSE
    v_base_limit := coalesce((v_settings.daily_quotas ->> p_action)::integer, 0);
  END IF;

  v_effective_limit := floor(v_base_limit * v_settings.emergency_quota_multiplier)::integer;
  IF v_soft_cap THEN
    v_effective_limit := floor(v_effective_limit * 0.5)::integer;
  END IF;

  -- Lock user's daily usage bucket
  INSERT INTO public.daily_usage_buckets (user_id, quota_date, action)
  VALUES (p_user_id, v_today, p_action)
  ON CONFLICT (user_id, quota_date, action) DO NOTHING;

  SELECT * INTO v_bucket
  FROM public.daily_usage_buckets
  WHERE user_id = p_user_id AND quota_date = v_today AND action = p_action
  FOR UPDATE;

  v_used_total := v_bucket.used_count + v_bucket.reserved_count;
  IF (v_used_total + 1) > (v_effective_limit + v_bucket.bonus_count) THEN
    RETURN QUERY SELECT
      false,
      'QUOTA_EXCEEDED',
      false,
      NULL::uuid,
      0,
      v_effective_limit + v_bucket.bonus_count,
      v_soft_cap;
    RETURN;
  END IF;

  -- Reserve 1 unit & estimated cost atomically
  UPDATE public.daily_usage_buckets
  SET reserved_count = reserved_count + 1,
      updated_at = now()
  WHERE user_id = p_user_id AND quota_date = v_today AND action = p_action;

  UPDATE public.cost_buckets
  SET reserved_usd = reserved_usd + p_estimated_cost_usd,
      updated_at = now()
  WHERE (scope = 'daily' AND period_key = v_today::text)
     OR (scope = 'monthly' AND period_key = v_month);

  INSERT INTO public.usage_ledger (
    idempotency_key, user_id, quota_date, month_key, action, units, status,
    estimated_cost_usd, expires_at
  )
  VALUES (
    p_idempotency_key, p_user_id, v_today, v_month, p_action, 1, 'reserved',
    p_estimated_cost_usd, now() + make_interval(secs => p_ttl_seconds)
  )
  RETURNING id INTO v_new_ledger_id;

  RETURN QUERY SELECT
    true,
    'RESERVED',
    false,
    v_new_ledger_id,
    GREATEST(0, (v_effective_limit + v_bucket.bonus_count) - (v_used_total + 1)),
    v_effective_limit + v_bucket.bonus_count,
    v_soft_cap;
END;
$$;

CREATE OR REPLACE FUNCTION public.commit_usage_and_budget(
  p_idempotency_key text,
  p_actual_cost_usd numeric
)
RETURNS TABLE (
  committed boolean,
  status text,
  actual_cost_usd numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.usage_ledger%ROWTYPE;
  v_safe_actual numeric(12,6) := GREATEST(0, coalesce(p_actual_cost_usd, 0));
BEGIN
  -- Lock ledger row
  SELECT * INTO v_row FROM public.usage_ledger
  WHERE idempotency_key = p_idempotency_key
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'NOT_FOUND', 0::numeric;
    RETURN;
  END IF;

  IF v_row.status = 'committed' THEN
    RETURN QUERY SELECT true, 'ALREADY_COMMITTED', v_row.actual_cost_usd;
    RETURN;
  END IF;

  IF v_row.status = 'refunded' THEN
    RETURN QUERY SELECT false, 'ALREADY_REFUNDED', 0::numeric;
    RETURN;
  END IF;

  -- Lock cost buckets deterministically
  PERFORM 1 FROM public.cost_buckets
  WHERE (scope = 'daily' AND period_key = v_row.quota_date::text)
     OR (scope = 'monthly' AND period_key = v_row.month_key)
  ORDER BY scope, period_key
  FOR UPDATE;

  UPDATE public.usage_ledger
  SET status = 'committed',
      actual_cost_usd = v_safe_actual,
      updated_at = now()
  WHERE id = v_row.id;

  UPDATE public.daily_usage_buckets
  SET reserved_count = GREATEST(0, reserved_count - v_row.units),
      used_count = used_count + v_row.units,
      updated_at = now()
  WHERE user_id = v_row.user_id AND quota_date = v_row.quota_date AND action = v_row.action;

  UPDATE public.cost_buckets
  SET reserved_usd = GREATEST(0, reserved_usd - v_row.estimated_cost_usd),
      committed_usd = committed_usd + v_safe_actual,
      updated_at = now()
  WHERE (scope = 'daily' AND period_key = v_row.quota_date::text)
     OR (scope = 'monthly' AND period_key = v_row.month_key);

  RETURN QUERY SELECT true, 'COMMITTED', v_safe_actual;
END;
$$;

CREATE OR REPLACE FUNCTION public.refund_usage_and_budget(
  p_idempotency_key text,
  p_reason text DEFAULT 'LLM_FAILURE'
)
RETURNS TABLE (
  refunded boolean,
  status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.usage_ledger%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.usage_ledger
  WHERE idempotency_key = p_idempotency_key
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'NOT_FOUND';
    RETURN;
  END IF;

  IF v_row.status = 'refunded' THEN
    RETURN QUERY SELECT true, 'ALREADY_REFUNDED';
    RETURN;
  END IF;

  PERFORM 1 FROM public.cost_buckets
  WHERE (scope = 'daily' AND period_key = v_row.quota_date::text)
     OR (scope = 'monthly' AND period_key = v_row.month_key)
  ORDER BY scope, period_key
  FOR UPDATE;

  IF v_row.status = 'reserved' THEN
    UPDATE public.daily_usage_buckets
    SET reserved_count = GREATEST(0, reserved_count - v_row.units),
        updated_at = now()
    WHERE user_id = v_row.user_id AND quota_date = v_row.quota_date AND action = v_row.action;

    UPDATE public.cost_buckets
    SET reserved_usd = GREATEST(0, reserved_usd - v_row.estimated_cost_usd),
        updated_at = now()
    WHERE (scope = 'daily' AND period_key = v_row.quota_date::text)
       OR (scope = 'monthly' AND period_key = v_row.month_key);
  ELSIF v_row.status = 'committed' THEN
    UPDATE public.daily_usage_buckets
    SET used_count = GREATEST(0, used_count - v_row.units),
        updated_at = now()
    WHERE user_id = v_row.user_id AND quota_date = v_row.quota_date AND action = v_row.action;

    UPDATE public.cost_buckets
    SET committed_usd = GREATEST(0, committed_usd - coalesce(v_row.actual_cost_usd, v_row.estimated_cost_usd)),
        updated_at = now()
    WHERE (scope = 'daily' AND period_key = v_row.quota_date::text)
       OR (scope = 'monthly' AND period_key = v_row.month_key);
  END IF;

  UPDATE public.usage_ledger
  SET status = 'refunded',
      refund_reason = p_reason,
      updated_at = now()
  WHERE id = v_row.id;

  RETURN QUERY SELECT true, 'REFUNDED';
END;
$$;

-- Restrict mutation RPCs strictly to service_role (never directly callable by client)
REVOKE ALL ON FUNCTION public.reclaim_expired_reservations_locked() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reserve_usage_and_budget(uuid, text, text, numeric, numeric, numeric, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.commit_usage_and_budget(text, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refund_usage_and_budget(text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reclaim_expired_reservations_locked() TO service_role;
GRANT EXECUTE ON FUNCTION public.reserve_usage_and_budget(uuid, text, text, numeric, numeric, numeric, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.commit_usage_and_budget(text, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_usage_and_budget(text, text) TO service_role;

-- Safe read-only RPC for logged-in teacher to inspect their remaining daily quotas
CREATE OR REPLACE FUNCTION public.get_my_daily_quotas()
RETURNS TABLE (
  action text,
  daily_limit integer,
  used_today integer,
  reserved_today integer,
  bonus_today integer,
  remaining_today integer
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_today date := public.vn_today();
  v_month text := public.vn_month_key();
  v_profile public.profiles%ROWTYPE;
  v_settings public.system_settings%ROWTYPE;
  v_is_newbie boolean := false;
  v_soft_cap boolean := false;
  v_hard_cap boolean := false;
  v_act text;
  v_base int;
  v_eff int;
  v_used int;
  v_res int;
  v_bonus int;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid;
  SELECT * INTO v_settings FROM public.system_settings WHERE id = 'global';
  v_is_newbie := (now() - v_profile.created_at) < interval '24 hours';

  SELECT EXISTS (
    SELECT 1 FROM public.admin_alerts
    WHERE alert_type = 'budget_80_pct' AND period_key IN (v_today::text, v_month)
  ) INTO v_soft_cap;

  SELECT EXISTS (
    SELECT 1 FROM public.admin_alerts
    WHERE alert_type = 'budget_100_pct' AND period_key IN (v_today::text, v_month)
  ) INTO v_hard_cap;

  FOR v_act IN SELECT unnest(ARRAY['exam', 'worksheet', 'lesson_plan', 'regenerate_question', 'extract_file']) LOOP
    IF v_is_newbie THEN
      v_base := coalesce((v_settings.newbie_quotas ->> v_act)::integer, 0);
    ELSE
      v_base := coalesce((v_settings.daily_quotas ->> v_act)::integer, 0);
    END IF;
    v_eff := floor(v_base * v_settings.emergency_quota_multiplier)::integer;

    IF v_hard_cap THEN
      v_eff := 0;
    ELSIF v_soft_cap THEN
      v_eff := floor(v_eff * 0.5)::integer;
    END IF;

    SELECT coalesce(b.used_count, 0), coalesce(b.reserved_count, 0), coalesce(b.bonus_count, 0)
    INTO v_used, v_res, v_bonus
    FROM public.daily_usage_buckets b
    WHERE b.user_id = v_uid AND b.quota_date = v_today AND b.action = v_act;

    v_used := coalesce(v_used, 0);
    v_res := coalesce(v_res, 0);
    v_bonus := coalesce(v_bonus, 0);

    -- If user already consumed >= halved limit (e.g. 4/5 before 80% cap hit),
    -- remaining_today clamps to 0 (no negative balance, no error).
    RETURN QUERY SELECT
      v_act,
      v_eff + v_bonus,
      v_used,
      v_res,
      v_bonus,
      GREATEST(0, (v_eff + v_bonus) - (v_used + v_res));
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_my_daily_quotas() TO authenticated;

-- -----------------------------------------------------------------------------
-- 10. Full Account Deletion (DB Cascade; Storage deleted via Storage API first)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_teacher_account(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'FORBIDDEN_ACCOUNT_DELETE: Must invoke via server Storage API workflow';
  END IF;

  -- Storage objects MUST be deleted via Supabase Storage API before calling this RPC.
  -- Deleting from auth.users cascades to profiles -> documents, classrooms,
  -- student_pseudonyms, student_identities, teacher_files, usage_ledger, etc.
  DELETE FROM auth.users WHERE id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_teacher_account(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_teacher_account(uuid) TO service_role;

-- -----------------------------------------------------------------------------
-- 11. Private Storage Bucket & Strict Teacher-Scoped Policies
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'teacher-uploads',
  'teacher-uploads',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 10485760,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY teacher_uploads_select_own ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'teacher-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY teacher_uploads_insert_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'teacher-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY teacher_uploads_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'teacher-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
