import { NextResponse } from "next/server";
import { createSession, normalizePhone, rolePath, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { phone?: string; password?: string } | null;
  const phone = typeof body?.phone === "string" && body.phone.length <= 64 ? normalizePhone(body.phone) : null;
  if (!phone || typeof body?.password !== "string" || !body.password || body.password.length > 1024) return NextResponse.json({ error: "شماره موبایل و رمز عبور معتبر وارد کنید." }, { status: 400 });
  const user = await db.user.findUnique({ where: { phone } });
  if (!user?.passwordHash || user.deletedAt || !verifyPassword(body.password, user.passwordHash)) return NextResponse.json({ error: "شماره موبایل یا رمز عبور صحیح نیست." }, { status: 401 });
  if (user.status !== "ACTIVE") return NextResponse.json({ error: "این حساب فعال نیست." }, { status: 403 });
  await createSession(user.id);
  return NextResponse.json({ redirectTo: rolePath(user.role) });
}
