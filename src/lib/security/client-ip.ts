/**
 * Trích xuất IP client đáng tin cậy trên Vercel và môi trường local.
 *
 * Theo tài liệu chính thức Vercel (`vercel.com/docs/headers/request-headers`):
 * - `x-vercel-forwarded-for`: do Vercel Edge ghi đè ở tầng hạ tầng và không bị proxy ngoài ghi đè.
 * - `x-real-ip`: tương đương trên Vercel, được Vercel ghi đè để chống giả mạo IP.
 * - Tuyệt đối KHÔNG tin các header client có thể tự đặt (`x-client-ip`, `cf-connecting-ip`,
 *   hoặc `x-forwarded-for` trên production khi không có header đáng tin của Vercel).
 */
export function extractClientIp(
  headers: Headers,
  env: Record<string, string | undefined> = process.env
): string {
  const isProdOrVercel = env.VERCEL === "1" || env.NODE_ENV === "production";

  const vercelFwd = headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelFwd) {
    return vercelFwd;
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  if (isProdOrVercel) {
    // Không tin `x-forwarded-for`, `x-client-ip`, `cf-connecting-ip` do client tự gửi
    return "unknown-ip";
  }

  // Chỉ fallback localhost trong môi trường dev cục bộ
  return "127.0.0.1";
}
