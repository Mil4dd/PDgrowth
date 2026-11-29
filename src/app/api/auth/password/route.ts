import { NextResponse } from "next/server";
import { createSession, normalizePhone, rolePath, setSessionCookie, verifyPassword } from "@/lib/auth";
import { reserveAuthAttempt } from "@/lib/auth-rate-limit";
import { db } from "@/lib/db";

const dummyHash = `scrypt:${"0".repeat(32)}:${"0".repeat(128)}`;
const badCredentials = () => NextResponse.json({ error: "شماره موبایل یا رمز عبور صحیح نیست." }, { status: 401 });

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { phone?: string; password?: string } | null;
  const phone = typeof body?.phone === "string" && body.phone.length <= 64 ? normalizePhone(body.phone) : null;
  if (!phone || typeof body?.password !== "string" || !body.password || body.password.length > 1024) return NextResponse.json({ error: "شماره موبایل و رمز عبور معتبر وارد کنید." }, { status: 400 });
  const attempt = await reserveAuthAttempt("password", phone);
  if (!attempt.allowed) return NextResponse.json({ error: "تعداد تلاش‌ها زیاد است. بعداً دوباره تلاش کنید." }, { status: 429, headers: { "Retry-After": String(attempt.retryAfter) } });
  const user = await db.user.findUnique({ where: { phone }, select: { id: true, passwordHash: true, role: true, status: true, deletedAt: true } });
  const verified = await verifyPassword(body.password, user?.passwordHash ?? dummyHash);
  if (!verified || !user?.passwordHash || user.deletedAt || user.status !== "ACTIVE") return badCredentials();
  try {
    const session = await db.$transaction(async (tx) => {
      const current = await tx.user.findFirst({
        where: { id: user.id, phone, passwordHash: user.passwordHash, role: user.role, status: "ACTIVE", deletedAt: null },
        select: { id: true },
      });
      if (!current) return null;
      const issued = await createSession(current.id, tx);
      await tx.authRateBucket.deleteMany({ where: { key: attempt.key } });
      return issued;
    }, { isolationLevel: "Serializable" });
    if (!session) return badCredentials();
    await setSessionCookie(session);
    return NextResponse.json({ redirectTo: rolePath(user.role) });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2034") {
      return NextResponse.json({ error: "وضعیت حساب هم‌زمان تغییر کرد. دوباره وارد شوید." }, { status: 409 });
    }
    throw error;
  }
}
