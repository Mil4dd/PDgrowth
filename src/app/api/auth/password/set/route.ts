import { NextResponse } from "next/server";
import { getCurrentUser, hashPassword } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "نشست شما معتبر نیست؛ دوباره وارد شوید." }, { status: 401 });
  const body = await request.json().catch(() => null) as { password?: string } | null;
  const password = body?.password ?? "";
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return NextResponse.json({ error: "رمز باید حداقل ۸ نویسه و شامل حرف و عدد باشد." }, { status: 400 });
  }
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordHash: hashPassword(password) } }),
    db.auditLog.create({ data: { actorId: user.id, action: "AUTH_PASSWORD_SET", entityType: "User", entityId: user.id } }),
  ]);
  return NextResponse.json({ ok: true });
}
