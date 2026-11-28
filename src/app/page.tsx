"use client";

import { useEffect, useMemo, useState } from "react";

type Txn = {
  id: number;
  type: "income" | "expense";
  amount: number;
  category: string;
  note: string;
  date: string;
};

const EXPENSE_CATS = ["Food", "Rent", "Transport", "Shopping", "Bills", "Health", "Entertainment", "Other"];
const INCOME_CATS = ["Salary", "Freelance", "Investments", "Gift", "Other"];
const CAT_COLORS = ["#6366f1", "#f59e0b", "#10b981", "#ef4444", "#06b6d4", "#ec4899", "#8b5cf6", "#64748b"];

const money = (n: number) =>
  n.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

const monthKey = (d: string) => d.slice(0, 7);
const monthLabel = (k: string) =>
  new Date(k + "-01T00:00:00").toLocaleDateString("en", { month: "short", year: "2-digit" });

export default function Home() {
  const [txns, setTxns] = useState<Txn[]>([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(EXPENSE_CATS[0]);
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/transactions")
      .then((r) => r.json())
      .then((d) => setTxns(Array.isArray(d) ? d : []))
      .finally(() => setLoading(false));
  }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, amount: Number(amount), category, note, date }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error ?? "Could not save");
    setTxns((prev) => [data, ...prev].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id));
    setAmount("");
    setNote("");
  }

  async function remove(id: number) {
    setTxns((prev) => prev.filter((t) => t.id !== id));
    await fetch(`/api/transactions/${id}`, { method: "DELETE" });
  }

  const monthTxns = useMemo(() => txns.filter((t) => monthKey(t.date) === month), [txns, month]);
  const income = monthTxns.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = monthTxns.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const balance = txns.reduce((s, t) => s + (t.type === "income" ? t.amount : -t.amount), 0);

  const byCategory = useMemo(() => {
    const m = new Map<string, number>();
    monthTxns.filter((t) => t.type === "expense").forEach((t) => m.set(t.category, (m.get(t.category) ?? 0) + t.amount));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [monthTxns]);

  const last6 = useMemo(() => {
    const keys: string[] = [];
    const d = new Date(month + "-01T00:00:00");
    for (let i = 5; i >= 0; i--) {
      const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
      keys.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`);
    }
    return keys.map((k) => {
      const ts = txns.filter((t) => monthKey(t.date) === k);
      return {
        k,
        inc: ts.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0),
        exp: ts.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0),
      };
    });
  }, [txns, month]);
  const maxBar = Math.max(1, ...last6.flatMap((m) => [m.inc, m.exp]));

  // Donut segments
  let acc = 0;
  const segments = byCategory.map(([cat, v], i) => {
    const start = acc / (expense || 1);
    acc += v;
    return { cat, v, start, end: acc / (expense || 1), color: CAT_COLORS[i % CAT_COLORS.length] };
  });
  const arc = (s: number, e: number) => {
    const r = 40;
    const a0 = 2 * Math.PI * s - Math.PI / 2;
    const a1 = 2 * Math.PI * e - Math.PI / 2;
    const large = e - s > 0.5 ? 1 : 0;
    if (e - s >= 0.9999) return `M 50 10 A 40 40 0 1 1 49.99 10`;
    return `M ${50 + r * Math.cos(a0)} ${50 + r * Math.sin(a0)} A ${r} ${r} 0 ${large} 1 ${50 + r * Math.cos(a1)} ${50 + r * Math.sin(a1)}`;
  };

  const card = "rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900";
  const input =
    "rounded-lg border border-zinc-300 bg-white px-3 py-2 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-800";

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-600 font-bold text-white">₹</div>
            <div>
              <h1 className="text-lg font-semibold">SpendWise</h1>
              <p className="text-xs text-zinc-500">Track income, expenses and where your money goes</p>
            </div>
          </div>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className={input} />
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className={card}>
            <p className="text-sm text-zinc-500">Income · {monthLabel(month)}</p>
            <p className="mt-1 text-2xl font-semibold text-emerald-600">{money(income)}</p>
          </div>
          <div className={card}>
            <p className="text-sm text-zinc-500">Expenses · {monthLabel(month)}</p>
            <p className="mt-1 text-2xl font-semibold text-rose-600">{money(expense)}</p>
          </div>
          <div className={card}>
            <p className="text-sm text-zinc-500">Overall balance</p>
            <p className={`mt-1 text-2xl font-semibold ${balance < 0 ? "text-rose-600" : ""}`}>{money(balance)}</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <form onSubmit={add} className={`${card} space-y-3 lg:col-span-2`}>
            <h2 className="font-semibold">Add transaction</h2>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800">
              {(["expense", "income"] as const).map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => {
                    setType(t);
                    setCategory((t === "expense" ? EXPENSE_CATS : INCOME_CATS)[0]);
                  }}
                  className={`rounded-md py-1.5 text-sm font-medium capitalize ${
                    type === t ? "bg-white shadow dark:bg-zinc-700" : "text-zinc-500"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount"
              className={`${input} w-full`}
            />
            <div className="grid grid-cols-2 gap-2">
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={input}>
                {(type === "expense" ? EXPENSE_CATS : INCOME_CATS).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
            </div>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note (optional)"
              className={`${input} w-full`}
            />
            {error && <p className="text-sm text-rose-600">{error}</p>}
            <button className="w-full rounded-lg bg-emerald-600 py-2 font-medium text-white hover:bg-emerald-700">
              Add {type}
            </button>
          </form>

          <div className={`${card} lg:col-span-3`}>
            <h2 className="mb-4 font-semibold">Last 6 months</h2>
            <div className="flex h-48 items-end gap-3">
              {last6.map((m) => (
                <div key={m.k} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-40 w-full items-end justify-center gap-1">
                    <div
                      title={`Income ${money(m.inc)}`}
                      className="w-1/3 rounded-t bg-emerald-500"
                      style={{ height: `${(m.inc / maxBar) * 100}%` }}
                    />
                    <div
                      title={`Expenses ${money(m.exp)}`}
                      className="w-1/3 rounded-t bg-rose-500"
                      style={{ height: `${(m.exp / maxBar) * 100}%` }}
                    />
                  </div>
                  <span className={`text-xs ${m.k === month ? "font-semibold" : "text-zinc-500"}`}>
                    {monthLabel(m.k)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-4 text-xs text-zinc-500">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-emerald-500" /> Income
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-rose-500" /> Expenses
              </span>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <div className={`${card} lg:col-span-2`}>
            <h2 className="mb-4 font-semibold">Spending by category</h2>
            {byCategory.length ? (
              <div className="flex items-center gap-4">
                <svg viewBox="0 0 100 100" className="h-36 w-36 shrink-0">
                  {segments.map((s) => (
                    <path key={s.cat} d={arc(s.start, s.end)} fill="none" stroke={s.color} strokeWidth="16" />
                  ))}
                </svg>
                <ul className="flex-1 space-y-1 text-sm">
                  {segments.map((s) => (
                    <li key={s.cat} className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
                      {s.cat}
                      <span className="ml-auto font-medium">{money(s.v)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-sm text-zinc-500">No expenses this month yet.</p>
            )}
          </div>

          <div className={`${card} lg:col-span-3`}>
            <h2 className="mb-3 font-semibold">Transactions · {monthLabel(month)}</h2>
            {loading ? (
              <p className="text-sm text-zinc-500">Loading…</p>
            ) : monthTxns.length ? (
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {monthTxns.map((t) => (
                  <li key={t.id} className="group flex items-center gap-3 py-2 text-sm">
                    <span
                      className={`grid h-8 w-8 place-items-center rounded-full text-xs font-bold ${
                        t.type === "income"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                      }`}
                    >
                      {t.category[0]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{t.category}</p>
                      <p className="truncate text-xs text-zinc-500">
                        {t.date}
                        {t.note && ` · ${t.note}`}
                      </p>
                    </div>
                    <span className={`font-semibold ${t.type === "income" ? "text-emerald-600" : "text-rose-600"}`}>
                      {t.type === "income" ? "+" : "−"}
                      {money(t.amount)}
                    </span>
                    <button
                      onClick={() => remove(t.id)}
                      aria-label="Delete"
                      className="text-zinc-400 hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-500">No transactions this month.</p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
