import { describe, expect, it } from "vitest";
import {
  canUseSharedSpecCache,
  computeNormalizedSpecHash,
} from "@/lib/cache/spec-cache";
import { GenerationSpec } from "@/lib/schemas/documents";

const BASE_SPEC: GenerationSpec = {
  documentType: "exam",
  subject: "Toán học",
  grade: "Lớp 10",
  topic: "Hàm số bậc hai",
  durationMinutes: 45,
  questionCount: 10,
  difficultyMix: {
    nhanBietPct: 40,
    thongHieuPct: 30,
    vanDungPct: 20,
    vanDungCaoPct: 10,
  },
  questionTypes: ["mcq_single", "true_false_multi", "numerical"],
};

describe("Shared spec_cache isolation rules", () => {
  it("allows shared cache ONLY for pure specs without files, pasted context, or classroom data", () => {
    expect(
      canUseSharedSpecCache({
        hasAttachments: false,
        hasPastedContext: false,
        hasClassroomData: false,
      })
    ).toBe(true);

    expect(
      canUseSharedSpecCache({
        hasAttachments: true,
        hasPastedContext: false,
        hasClassroomData: false,
      })
    ).toBe(false);

    expect(
      canUseSharedSpecCache({
        hasAttachments: false,
        hasPastedContext: true,
        hasClassroomData: false,
      })
    ).toBe(false);

    expect(
      canUseSharedSpecCache({
        hasAttachments: false,
        hasPastedContext: false,
        hasClassroomData: true,
      })
    ).toBe(false);
  });

  it("returns null hash whenever private context exists, preventing shared cache writes", () => {
    expect(
      computeNormalizedSpecHash(BASE_SPEC, {
        hasAttachments: true,
        hasPastedContext: false,
        hasClassroomData: false,
      })
    ).toBeNull();

    expect(
      computeNormalizedSpecHash(BASE_SPEC, {
        hasAttachments: false,
        hasPastedContext: true,
        hasClassroomData: false,
      })
    ).toBeNull();

    expect(
      computeNormalizedSpecHash(BASE_SPEC, {
        hasAttachments: false,
        hasPastedContext: false,
        hasClassroomData: true,
      })
    ).toBeNull();
  });

  it("produces identical SHA-256 hash for NFD vs NFC Vietnamese strings and reordered questionTypes", () => {
    const nfcSpec = { ...BASE_SPEC, topic: "Hàm số bậc hai".normalize("NFC") };
    const nfdSpec = {
      ...BASE_SPEC,
      topic: "  HÀM SỐ BẬC HAI  ".normalize("NFD"),
      questionTypes: [...BASE_SPEC.questionTypes].reverse(),
    };

    const pure = {
      hasAttachments: false,
      hasPastedContext: false,
      hasClassroomData: false,
    };

    const h1 = computeNormalizedSpecHash(nfcSpec, pure);
    const h2 = computeNormalizedSpecHash(nfdSpec, pure);

    expect(h1).toBeTruthy();
    expect(h1).toBe(h2);
  });
});
