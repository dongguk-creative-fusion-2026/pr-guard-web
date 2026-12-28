import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";

export const dynamic = "force-dynamic";

export async function GET() {
  const expected = process.env.PRGUARD_INSTALLER_SHA256;
  if (!expected || !/^[a-f0-9]{64}$/i.test(expected)) return new Response(null, { status: 404 });
  try {
    const bytes = await readFile(join(process.cwd(), ".next", "PRGuard-Codex-Setup.msi"));
    if (createHash("sha256").update(bytes).digest("hex") !== expected.toLowerCase()) {
      return new Response("설치 파일 검증에 실패했습니다.", { status: 503 });
    }
    return new Response(new Uint8Array(bytes), { headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": 'attachment; filename="PRGuard-Codex-Setup.msi"',
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch {
    return new Response("설치 파일을 준비할 수 없습니다.", { status: 503 });
  }
}
