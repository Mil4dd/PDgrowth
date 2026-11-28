import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser, normalizePhone } from "@/lib/auth";
import { db } from "@/lib/db";

function text(value: unknown, max: number) {
  return typeof value === "string"
    ? value.trim().replace(/\s+/g, " ").slice(0, max)
    : "";
}

export async function POST(request: Request) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE")
    return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 403 });

  const body = (await request.json().catch(() => null)) as {
    phone?: string;
    firstName?: string;
    lastName?: string;
    employeeCode?: string;
  } | null;

  const phone = normalizePhone(body?.phone ?? "");
  const firstName = text(body?.firstName, 60);
  const lastName = text(body?.lastName, 80);
  const employeeCode = text(body?.employeeCode, 20);

  if (!phone)
    return NextResponse.json({ error: "شماره موبایل پشتیبان معتبر نیست." }, { status: 400 });
  if (!firstName || !lastName)
    return NextResponse.json({ error: "نام و نام خانوادگی پشتیبان را وارد کنید." }, { status: 400 });
  if (!employeeCode)
    return NextResponse.json({ error: "کد کارمندی پشتیبان را وارد کنید." }, { status: 400 });

  const [phoneOwner, codeOwner] = await Promise.all([
    db.user.findUnique({ where: { phone }, select: { id: true } }),
    db.supportProfile.findUnique({
      where: { employeeCode },
      select: { id: true },
    }),
  ]);

  if (phoneOwner)
    return NextResponse.json({ error: "این شماره موبایل قبلاً برای حساب دیگری ثبت شده است." }, { status: 409 });
  if (codeOwner)
    return NextResponse.json({ error: "این کد کارمندی قبلاً ثبت شده است." }, { status: 409 });

  // Admin-created support accounts are verified at creation time
  const support = await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        phone,
        firstName,
        lastName,
        role: "SUPPORT",
        status: "ACTIVE",
        supportProfile: {
          create: { employeeCode },
        },
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: admin.id,
        action: "SUPPORT_CREATED",
        entityType: "User",
        entityId: user.id,
      },
    });
    return user;
  });

  return NextResponse.json({ ok: true, supportId: support.id }, { status: 201 });
}
