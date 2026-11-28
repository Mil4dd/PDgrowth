import { NextResponse } from "next/server";
import { createSession, normalizePhone, rolePath, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { phone?: string; password?: string } | null;
  const phone = normalizePhone(body?.phone ?? "");
  if (!phone || !body?.password) return NextResponse.json({ error: "شماره موبایل و رمز عبور را وارد کنید." }, { status: 400 });
  const user = await db.user.findUnique({ where: { phone } });
  if (!user?.passwordHash || !verifyPassword(body.password, user.passwordHash)) return NextResponse.json({ error: "شماره موبایل یا رمز عبور صحیح نیست." }, { status: 401 });
  if (user.status !== "ACTIVE") return NextResponse.json({ error: "این حساب فعال نیست." }, { status: 403 });
  await createSession(user.id);
  return NextResponse.json({ redirectTo: rolePath(user.role) });
}
