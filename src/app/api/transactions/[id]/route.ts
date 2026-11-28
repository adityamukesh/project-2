import { NextResponse } from "next/server";
import { query } from "@/lib/store";
import { getUserId } from "@/lib/user";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await getUserId();
  const { id } = await params;
  await query(`DELETE FROM transactions WHERE id = $1 AND user_id = $2`, [Number(id), uid]);
  return NextResponse.json({ ok: true });
}
