import { SupabaseClient } from "@supabase/supabase-js";

const BUCKET_NAME = "teacher-uploads";

/**
 * Thu thập toàn bộ đường dẫn file thuộc về teacherId trong bucket private
 * bằng Supabase Storage API (đệ quy theo thư mục con nếu có).
 */
async function listTeacherStoragePaths(
  adminClient: SupabaseClient,
  prefix: string
): Promise<string[]> {
  const collected: string[] = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const { data, error } = await adminClient.storage
      .from(BUCKET_NAME)
      .list(prefix, { limit, offset });

    if (error) {
      throw new Error(`STORAGE_LIST_FAILED: ${error.message}`);
    }
    if (!data || data.length === 0) break;

    for (const item of data) {
      const fullPath = `${prefix}/${item.name}`;
      if (item.id === null) {
        // Folder entry -> recurse
        const nested = await listTeacherStoragePaths(adminClient, fullPath);
        collected.push(...nested);
      } else {
        collected.push(fullPath);
      }
    }

    if (data.length < limit) break;
    offset += limit;
  }

  return collected;
}

/**
 * Xóa tài khoản giáo viên an toàn theo đúng chuẩn Supabase:
 * 1. Xóa toàn bộ tệp trong Storage qua Storage API (KHÔNG xóa trực tiếp bảng storage.objects bằng SQL).
 * 2. Gọi RPC `delete_teacher_account` để xóa auth.users và cascade toàn bộ dữ liệu DB.
 */
export async function deleteTeacherAccountWithStorage(
  adminClient: SupabaseClient,
  teacherId: string
): Promise<{ deletedFilesCount: number }> {
  if (!teacherId || !teacherId.trim()) {
    throw new Error("INVALID_TEACHER_ID");
  }

  const paths = await listTeacherStoragePaths(adminClient, teacherId);

  if (paths.length > 0) {
    const { error: removeErr } = await adminClient.storage
      .from(BUCKET_NAME)
      .remove(paths);
    if (removeErr) {
      throw new Error(`STORAGE_REMOVE_FAILED: ${removeErr.message}`);
    }
  }

  const { error: rpcErr } = await adminClient.rpc("delete_teacher_account", {
    p_user_id: teacherId,
  });
  if (rpcErr) {
    throw new Error(`ACCOUNT_DELETE_RPC_FAILED: ${rpcErr.message}`);
  }

  return { deletedFilesCount: paths.length };
}
