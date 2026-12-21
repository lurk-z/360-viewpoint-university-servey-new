import { z } from 'zod';
import { getAdminSession } from '../../../../src/server/auth';
import { getTourRevisionComparison } from '../../../../src/server/tour-structure-repository';

export const dynamic = 'force-dynamic';

const idSchema = z.uuid();
const offsetSchema = z.string().regex(/^\d{1,6}$/).transform(Number).pipe(z.number().int().min(0).max(200_000));

function json(value: object, status = 200): Response {
  return Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function GET(request: Request): Promise<Response> {
  if (!await getAdminSession()) return json({ error: 'กรุณาเข้าสู่ระบบผู้ดูแล' }, 401);

  const params = new URL(request.url).searchParams;
  const id = idSchema.safeParse(params.get('id'));
  const offset = offsetSchema.safeParse(params.get('offset') ?? '0');
  if (!id.success || !offset.success) return json({ error: 'รายการประวัติไม่ถูกต้อง' }, 400);

  try {
    const comparison = await getTourRevisionComparison(id.data, offset.data);
    return comparison ? json(comparison) : json({ error: 'ไม่พบรายการประวัตินี้' }, 404);
  } catch {
    return json({ error: 'โหลดรายละเอียดการแก้ไขไม่สำเร็จ กรุณาลองใหม่' }, 503);
  }
}
