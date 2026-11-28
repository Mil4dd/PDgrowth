import { getCurrentUser, hashPassword, normalizePhone } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Prisma } from "../../../../../../generated/prisma/client";

const userFields = { id: true, firstName: true, lastName: true, phone: true, role: true, createdAt: true } as const;

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET() {
  const admin = await getCurrentUser();
  if (admin?.role !== "ADMIN" || admin.status !== "ACTIVE") return reply({ error: "دسترسی مجاز نیست." }, 403);
  const users = await db.user.findMany({
    where: { deletedAt: null },
    select: userFields,
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }, { id: "asc" }],
  });
  return reply({ users });
}

export async function POST(request: Request) {
  const admin = await getCurrentUser();
  if (admin?.role !== "ADMIN" || admin.status !== "ACTIVE") return reply({ error: "دسترسی مجاز نیست." }, 403);
  const input = await request.json().catch(() => null);
  const query = typeof input?.query === "string" ? input.query.trim() : "";
  if (query.length === 1 || query.length > 100) return reply({ error: "برای جست‌وجو ۲ تا ۱۰۰ نویسه وارد کنید." }, 400);
  const page = input?.page ?? 0;
  if (!Number.isSafeInteger(page) || page < 0 || page > 80000000) return reply({ error: "شماره صفحه معتبر نیست." }, 400);
  const phone = normalizePhone(query);
  const users = await db.user.findMany({
    where: {
      deletedAt: null,
      OR: query ? [
        { phone: { contains: phone ?? query } },
        { AND: query.split(/\s+/).map((word: string) => ({
          OR: [{ firstName: { contains: word, mode: "insensitive" } }, { lastName: { contains: word, mode: "insensitive" } }],
        })) },
      ] : undefined,
    },
    select: userFields,
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }, { id: "asc" }],
    skip: page * 25,
    take: 26,
  });
  return reply({ users: users.slice(0, 25), more: users.length > 25 });
}

export async function PATCH(request: Request) {
  const admin = await getCurrentUser();
  if (admin?.role !== "ADMIN" || admin.status !== "ACTIVE") return reply({ error: "دسترسی مجاز نیست." }, 403);
  const input = await request.json().catch(() => null);
  if (typeof input?.id !== "string" || !input.id || (input.phone !== undefined && typeof input.phone !== "string") ||
      (input.password !== undefined && typeof input.password !== "string")) return reply({ error: "اطلاعات حساب معتبر نیست." }, 400);
  const phone = input.phone === undefined ? undefined : normalizePhone(input.phone);
  const password: string | undefined = input.password;
  if (phone === null) return reply({ error: "شماره موبایل معتبر نیست." }, 400);
  if (password !== undefined && (password.length < 8 || password.length > 128 || !/[A-Za-z]/.test(password) || !/\d/.test(password))) {
    return reply({ error: "رمز باید ۸ تا ۱۲۸ نویسه و شامل حرف انگلیسی و عدد باشد." }, 400);
  }
  const passwordHash = password === undefined ? undefined : hashPassword(password);
  try {
    return await db.$transaction(async (tx) => {
      const target = await tx.user.findFirst({ where: { id: input.id, deletedAt: null }, select: userFields });
      if (!target) return reply({ error: "کاربر پیدا نشد." }, 404);
      const phoneChanged = phone !== undefined && phone !== target.phone;
      if (!phoneChanged && passwordHash === undefined) return reply({ error: "شماره یا رمز جدید وارد کنید." }, 400);
      const data: Prisma.UserUpdateInput = {};
      if (phoneChanged) { data.phone = phone; data.phoneVerifiedAt = null; }
      if (passwordHash !== undefined) data.passwordHash = passwordHash;
      const user = await tx.user.update({ where: { id: target.id }, data, select: userFields });
      const now = new Date();
      await tx.session.updateMany({ where: { userId: target.id, revokedAt: null }, data: { revokedAt: now } });
      await tx.otpChallenge.updateMany({
        where: { phone: { in: phoneChanged ? [target.phone, phone] : [target.phone] }, consumedAt: null },
        data: { consumedAt: now },
      });
      await tx.auditLog.create({ data: {
        actorId: admin.id, entityType: "User", entityId: target.id,
        action: phoneChanged && passwordHash !== undefined ? "ADMIN_LOGIN_DETAILS_CHANGED" : phoneChanged ? "ADMIN_LOGIN_PHONE_CHANGED" : "ADMIN_PASSWORD_RESET",
      } });
      return reply({ user, signedOut: admin.id === target.id });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
    if (code === "P2002") return reply({ error: "این شماره برای حساب دیگری ثبت شده است." }, 409);
    if (code === "P2034") return reply({ error: "حساب هم‌زمان تغییر کرد. دوباره تلاش کنید." }, 409);
    throw error;
  }
}
