import { createHash } from "node:crypto";
import { GenerationSpec } from "@/lib/schemas/documents";

export interface CacheEligibilityInput {
  hasAttachments: boolean;
  hasPastedContext: boolean;
  hasClassroomData: boolean;
}

/**
 * Quy tắc cách ly cache:
 * Cache dùng chung (`spec_cache`) CHỈ hợp lệ khi là Spec thuần
 * (không có tệp đính kèm, không có ngữ cảnh dán vào, không gắn dữ liệu lớp học).
 */
export function canUseSharedSpecCache(input: CacheEligibilityInput): boolean {
  return (
    !input.hasAttachments &&
    !input.hasPastedContext &&
    !input.hasClassroomData
  );
}

/**
 * Chuẩn hóa Unicode NFC + sắp xếp khóa ổn định để băm SHA-256 làm cache key.
 */
export function computeNormalizedSpecHash(
  spec: GenerationSpec,
  eligibility: CacheEligibilityInput
): string | null {
  if (!canUseSharedSpecCache(eligibility)) {
    return null;
  }

  const canonicalObject = {
    documentType: spec.documentType,
    subject: spec.subject.trim().normalize("NFC").toLowerCase(),
    grade: spec.grade.trim().normalize("NFC").toLowerCase(),
    topic: spec.topic.trim().normalize("NFC").toLowerCase().replace(/\s+/g, " "),
    bookSeries: spec.bookSeries || null,
    durationMinutes: spec.durationMinutes,
    questionCount: spec.questionCount,
    difficultyMix: {
      nhanBietPct: spec.difficultyMix.nhanBietPct,
      thongHieuPct: spec.difficultyMix.thongHieuPct,
      vanDungPct: spec.difficultyMix.vanDungPct,
      vanDungCaoPct: spec.difficultyMix.vanDungCaoPct,
    },
    questionTypes: [...spec.questionTypes].sort(),
    abilityGroup: spec.abilityGroup || null,
    isIelts: Boolean(spec.isIelts),
  };

  return createHash("sha256")
    .update(JSON.stringify(canonicalObject), "utf8")
    .digest("hex");
}
