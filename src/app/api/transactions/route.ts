import { NextResponse } from "next/server";
import { query, Txn, TXN_COLS } from "@/lib/store";
import { getUserId } from "@/lib/user";

export async function GET() {
  const uid = await getUserId();
  const rows = await query<Txn>(
    `SELECT ${TXN_COLS} FROM transactions WHERE user_id = $1 ORDER BY date DESC, id DESC`,
    [uid],
  );
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const uid = await getUserId();
  const body = await req.json().catch(() => ({}));
  const type = body.type === "income" ? "income" : body.type === "expense" ? "expense" : null;
  const amount = Number(body.amount);
  const category = String(body.category ?? "").trim().slice(0, 50);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(body.date ?? "") ? body.date : new Date().toISOString().slice(0, 10);
  if (!type) return NextResponse.json({ error: "Type must be income or expense" }, { status: 400 });
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e9)
    return NextResponse.json({ error: "Amount must be a positive number" }, { status: 400 });
  if (!category) return NextResponse.json({ error: "Category is required" }, { status: 400 });

  const [row] = await query<Txn>(
    `INSERT INTO transactions (user_id, type, amount, category, note, date)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${TXN_COLS}`,
    [uid, type, Math.round(amount * 100) / 100, category, String(body.note ?? "").slice(0, 200), date],
  );
  return NextResponse.json(row, { status: 201 });
}
