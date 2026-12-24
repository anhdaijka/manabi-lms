/**
 * Chuyển tên Workspace (hỗ trợ tiếng Việt có dấu) sang slug hợp lệ:
 * ^[a-z0-9]+(?:-[a-z0-9]+)*$
 */
export function toWorkspaceSlug(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
