import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { assertNoStudentPII } from "@/lib/privacy/llm-context";
import { deleteTeacherAccountWithStorage } from "@/lib/supabase/account-deletion";

function loadEnvLocalIfPresent() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvLocalIfPresent();

const SUPABASE_URL = process.env.SUPABASE_LOCAL_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_LOCAL_ANON_KEY || "";
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_LOCAL_SERVICE_ROLE_KEY || "";

const HAS_LOCAL_SUPABASE = Boolean(
  SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_SERVICE_KEY
);

describe.runIf(HAS_LOCAL_SUPABASE)(
  "Supabase Phase 1 DB Integration (RLS, 50-Concurrent RPCs, Cost Cap, Zero-PII, Cascade Delete)",
  () => {
    let adminClient: SupabaseClient;
    let clientA: SupabaseClient;
    let clientB: SupabaseClient;
    let clientD: SupabaseClient;
    let userAId = "";
    let userBId = "";
    let userCId = "";
    let userDId = "";

    const emailA = `teacher-a-${Date.now()}@test.local`;
    const emailB = `teacher-b-${Date.now()}@test.local`;
    const emailC = `teacher-c-${Date.now()}@test.local`;
    const emailD = `teacher-d-${Date.now()}@test.local`;
    const testPassword = "TestPassword!2026";

    beforeAll(async () => {
      adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      const uA = await adminClient.auth.admin.createUser({
        email: emailA,
        password: testPassword,
        email_confirm: true,
      });
      if (uA.error || !uA.data.user) throw uA.error;
      userAId = uA.data.user.id;

      const uB = await adminClient.auth.admin.createUser({
        email: emailB,
        password: testPassword,
        email_confirm: true,
      });
      if (uB.error || !uB.data.user) throw uB.error;
      userBId = uB.data.user.id;

      const uC = await adminClient.auth.admin.createUser({
        email: emailC,
        password: testPassword,
        email_confirm: true,
      });
      if (uC.error || !uC.data.user) throw uC.error;
      userCId = uC.data.user.id;

      const uD = await adminClient.auth.admin.createUser({
        email: emailD,
        password: testPassword,
        email_confirm: true,
      });
      if (uD.error || !uD.data.user) throw uD.error;
      userDId = uD.data.user.id;

      // Backdate User C & User D > 24h so standard daily quota (5 exams) applies
      const oldDate = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
      await adminClient
        .from("profiles")
        .update({ created_at: oldDate })
        .in("id", [userCId, userDId]);

      clientA = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      clientB = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      clientD = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      await clientA.auth.signInWithPassword({ email: emailA, password: testPassword });
      await clientB.auth.signInWithPassword({ email: emailB, password: testPassword });
      await clientD.auth.signInWithPassword({ email: emailD, password: testPassword });
    });

    afterAll(async () => {
      for (const uid of [userAId, userBId, userCId, userDId]) {
        if (uid) {
          await deleteTeacherAccountWithStorage(adminClient, uid);
        }
      }
    });

    it("enforces strict RLS isolation between Teacher A and Teacher B and blocks privilege escalation", async () => {
      // Teacher A creates classroom, pseudonym, identity (PII), document, and private storage object
      const { data: cls, error: clsErr } = await clientA
        .from("classrooms")
        .insert({ teacher_id: userAId, name: "10A1", grade: "Lớp 10", subject: "Toán" })
        .select()
        .single();
      expect(clsErr).toBeNull();
      expect(cls).toBeTruthy();

      const { data: pseudo, error: pErr } = await clientA
        .from("student_pseudonyms")
        .insert({
          classroom_id: cls.id,
          teacher_id: userAId,
          anon_code: "HS-001",
          ability_group: "yeu",
        })
        .select()
        .single();
      expect(pErr).toBeNull();

      const { error: idErr } = await clientA.from("student_identities").insert({
        student_id: pseudo.id,
        teacher_id: userAId,
        full_name: "Nguyễn Minh An",
        email: "an.nguyen@school.vn",
        birth_year: 2010,
        real_student_code: "REAL-999",
      });
      expect(idErr).toBeNull();

      const { data: doc, error: docErr } = await clientA
        .from("documents")
        .insert({
          teacher_id: userAId,
          doc_type: "exam",
          title: "Đề Toán 10 riêng tư",
          subject: "Toán",
          grade: "Lớp 10",
          content: { questions: [] },
        })
        .select()
        .single();
      expect(docErr).toBeNull();

      const storagePath = `${userAId}/sample.pdf`;
      const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
      const up = await clientA.storage
        .from("teacher-uploads")
        .upload(storagePath, pdfBytes, { contentType: "application/pdf" });
      expect(up.error).toBeNull();

      // Teacher B cannot read or mutate any of Teacher A's resources
      const bDocs = await clientB.from("documents").select("*").eq("id", doc.id);
      expect(bDocs.data).toEqual([]);

      const bUpdate = await clientB
        .from("documents")
        .update({ title: "Hacked" })
        .eq("id", doc.id)
        .select();
      expect(bUpdate.data).toEqual([]);

      const bClass = await clientB.from("classrooms").select("*").eq("id", cls.id);
      expect(bClass.data).toEqual([]);

      const bStudents = await clientB
        .from("student_identities")
        .select("*")
        .eq("student_id", pseudo.id);
      expect(bStudents.data).toEqual([]);

      const bStorage = await clientB.storage
        .from("teacher-uploads")
        .download(storagePath);
      expect(bStorage.error).toBeTruthy();

      // Teacher A cannot escalate role, set is_banned, or write ledger/cache/quotas directly
      const roleEsc = await clientA
        .from("profiles")
        .update({ role: "admin" })
        .eq("id", userAId);
      expect(roleEsc.error).toBeTruthy();

      const ledgerWrite = await clientA.from("usage_ledger").insert({
        idempotency_key: "client-spoof",
        user_id: userAId,
        quota_date: "2026-12-15",
        month_key: "2026-12",
        action: "exam",
        units: 1,
        status: "committed",
        expires_at: new Date().toISOString(),
      });
      expect(ledgerWrite.error).toBeTruthy();

      const cacheWrite = await clientA.from("spec_cache").insert({
        spec_hash: "spoof-hash",
        doc_type: "exam",
        normalized_spec: {},
        content: {},
      });
      expect(cacheWrite.error).toBeTruthy();

      // Zero-PII check on LLM classroom context RPC
      const { data: llmCtx, error: ctxErr } = await clientA.rpc(
        "get_classroom_llm_context",
        { p_classroom_id: cls.id }
      );
      expect(ctxErr).toBeNull();
      expect(llmCtx?.length).toBe(1);
      expect(() =>
        assertNoStudentPII(llmCtx, {
          fullNames: ["Nguyễn Minh An"],
          emails: ["an.nguyen@school.vn"],
          birthYears: [2010],
          realStudentCodes: ["REAL-999"],
        })
      ).not.toThrow();
    });

    it("handles idempotency, single refund, and expired reservation reclaim", async () => {
      const idemKey = `idem-${randomUUID()}`;

      // Reserve twice with the same key -> deducts only once
      const first = await adminClient.rpc("reserve_usage_and_budget", {
        p_user_id: userCId,
        p_action: "worksheet",
        p_idempotency_key: idemKey,
        p_estimated_cost_usd: 0.01,
        p_daily_cost_cap_usd: 5.0,
        p_monthly_cost_cap_usd: 20.0,
        p_ttl_seconds: 120,
      });
      expect(first.error).toBeNull();
      expect(first.data?.[0]?.allowed).toBe(true);
      expect(first.data?.[0]?.already_processed).toBe(false);

      const second = await adminClient.rpc("reserve_usage_and_budget", {
        p_user_id: userCId,
        p_action: "worksheet",
        p_idempotency_key: idemKey,
        p_estimated_cost_usd: 0.01,
        p_daily_cost_cap_usd: 5.0,
        p_monthly_cost_cap_usd: 20.0,
        p_ttl_seconds: 120,
      });
      expect(second.data?.[0]?.already_processed).toBe(true);

      // Refund twice -> refunds only once
      const ref1 = await adminClient.rpc("refund_usage_and_budget", {
        p_idempotency_key: idemKey,
        p_reason: "TEST_ERROR",
      });
      expect(ref1.data?.[0]?.status).toBe("REFUNDED");

      const ref2 = await adminClient.rpc("refund_usage_and_budget", {
        p_idempotency_key: idemKey,
        p_reason: "TEST_ERROR",
      });
      expect(ref2.data?.[0]?.status).toBe("ALREADY_REFUNDED");
    });

    it("never exceeds daily quota under 50 concurrent requests for the same user", async () => {
      const calls = Array.from({ length: 50 }, (_, idx) =>
        adminClient.rpc("reserve_usage_and_budget", {
          p_user_id: userCId,
          p_action: "exam",
          p_idempotency_key: `conc-quota-${idx}-${randomUUID()}`,
          p_estimated_cost_usd: 0.01,
          p_daily_cost_cap_usd: 10.0,
          p_monthly_cost_cap_usd: 50.0,
          p_ttl_seconds: 120,
        })
      );

      const responses = await Promise.all(calls);
      const allowedCount = responses.filter((r) => r.data?.[0]?.allowed === true).length;
      const rejectedCount = responses.filter(
        (r) => r.data?.[0]?.allowed === false && r.data?.[0]?.reason === "QUOTA_EXCEEDED"
      ).length;

      // User C standard daily exam quota is 5
      expect(allowedCount).toBe(5);
      expect(rejectedCount).toBe(45);
    });

    it("handles 80% soft budget cap cleanly when user already used 4/5 daily exams", async () => {
      // User D commits 4/5 exams under high budget cap (10.0 USD)
      for (let i = 0; i < 4; i++) {
        const k = `userD-pre80-${i}-${randomUUID()}`;
        const res = await adminClient.rpc("reserve_usage_and_budget", {
          p_user_id: userDId,
          p_action: "exam",
          p_idempotency_key: k,
          p_estimated_cost_usd: 0.02,
          p_daily_cost_cap_usd: 10.0,
          p_monthly_cost_cap_usd: 50.0,
          p_ttl_seconds: 120,
        });
        expect(res.data?.[0]?.allowed).toBe(true);
        await adminClient.rpc("commit_usage_and_budget", {
          p_idempotency_key: k,
          p_actual_cost_usd: 0.02,
        });
      }

      // Accumulated daily cost = 0.05 (User C) + 0.08 (User D) = 0.13
      // Set daily cap = 0.16 -> 0.13 / 0.16 = 81.25% (>= 80% soft cap, < 100% hard cap)
      // Standard exam limit (5) halves to floor(5 * 0.5) = 2; user D already has 4 used.
      const fifth = await adminClient.rpc("reserve_usage_and_budget", {
        p_user_id: userDId,
        p_action: "exam",
        p_idempotency_key: `userD-at80-5th-${randomUUID()}`,
        p_estimated_cost_usd: 0.01,
        p_daily_cost_cap_usd: 0.16,
        p_monthly_cost_cap_usd: 50.0,
        p_ttl_seconds: 120,
      });
      expect(fifth.error).toBeNull();
      expect(fifth.data?.[0]?.allowed).toBe(false);
      expect(fifth.data?.[0]?.reason).toBe("QUOTA_EXCEEDED");
      expect(fifth.data?.[0]?.soft_cap_active).toBe(true);
      expect(fifth.data?.[0]?.remaining_today).toBe(0);

      // Verify get_my_daily_quotas clamps remaining_today to 0 without error or negative value
      const quotasRes = await clientD.rpc("get_my_daily_quotas");
      expect(quotasRes.error).toBeNull();
      const examQuota = quotasRes.data?.find((q: { action: string }) => q.action === "exam");
      expect(examQuota).toBeDefined();
      expect(examQuota.used_today).toBe(4);
      expect(examQuota.daily_limit).toBe(2);
      expect(examQuota.remaining_today).toBe(0);
    });

    it("never exceeds hard cost cap under 50 concurrent requests near threshold", async () => {
      // Current daily cost is ~0.13; set tight cap = 0.17 with 0.02 per worksheet (max 2 succeed)
      const calls = Array.from({ length: 50 }, (_, idx) =>
        adminClient.rpc("reserve_usage_and_budget", {
          p_user_id: userCId,
          p_action: "worksheet",
          p_idempotency_key: `conc-cost-${idx}-${randomUUID()}`,
          p_estimated_cost_usd: 0.02,
          p_daily_cost_cap_usd: 0.17,
          p_monthly_cost_cap_usd: 50.0,
          p_ttl_seconds: 120,
        })
      );

      const responses = await Promise.all(calls);
      const allowedCount = responses.filter((r) => r.data?.[0]?.allowed === true).length;
      const budgetRejected = responses.filter(
        (r) => r.data?.[0]?.reason === "BUDGET_EXCEEDED"
      ).length;

      expect(allowedCount).toBeLessThanOrEqual(2);
      expect(budgetRejected).toBeGreaterThanOrEqual(48);
    });

    it("deletes storage objects via Storage API and cascades DB deletion on account delete", async () => {
      const storagePath = `${userAId}/sample.pdf`;
      const { deletedFilesCount } = await deleteTeacherAccountWithStorage(
        adminClient,
        userAId
      );
      expect(deletedFilesCount).toBe(1);
      userAId = ""; // prevent double delete in afterAll

      const prof = await adminClient.from("profiles").select("*").eq("email", emailA);
      expect(prof.data).toEqual([]);

      const st = await adminClient.storage
        .from("teacher-uploads")
        .download(storagePath);
      expect(st.error).toBeTruthy();

      const listed = await adminClient.storage
        .from("teacher-uploads")
        .list(storagePath.split("/")[0]);
      expect(listed.data).toEqual([]);
    });
  }
);
