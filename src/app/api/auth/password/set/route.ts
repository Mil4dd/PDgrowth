import { NextResponse } from "next/server";
import { getCurrentUser, hashPassword } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "نشست شما معتبر نیست؛ دوباره وارد شوید." }, { status: 401 });
  const body = await request.json().catch(() => null) as { password?: string } | null;
  const password = body?.password;
  if (typeof password !== "string" || password.length < 8 || password.length > 128 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return NextResponse.json({ error: "رمز باید ۸ تا ۱۲۸ نویسه و شامل حرف و عدد باشد." }, { status: 400 });
  }
  if (await db.user.count({ where: { id: user.id, passwordHash: { not: null } } })) return NextResponse.json({ error: "برای این حساب رمز ثابت ثبت شده است." }, { status: 409 });
  const passwordHash = hashPassword(password);
  return db.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({ where: { id: user.id, passwordHash: null, status: "ACTIVE", deletedAt: null }, data: { passwordHash } });
    if (!updated.count) return NextResponse.json({ error: "تنظیم رمز برای این حساب ممکن نیست." }, { status: 409 });
    await tx.auditLog.create({ data: { actorId: user.id, action: "AUTH_PASSWORD_SET", entityType: "User", entityId: user.id } });
    return NextResponse.json({ ok: true });
  });
}
