import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ROLE_LABELS, faDate, formatAction, getEntityLabel } from "@/lib/audit-log-format";
import type { Prisma, UserRole } from "../../../../../generated/prisma/client";

const roles = new Set<string>(["ADMIN", "DOCTOR", "SUPPORT", "GUARDIAN"]);

function csvRow(cells: string[]) {
  return cells.map((cell) => {
    const safe = /^[\s\uFEFF]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(cell) ? `'${cell}` : cell;
    return `"${safe.replace(/"/g, '""')}"`;
  }).join(",");
}

export async function GET(request: Request) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") {
    return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 403 });
  }

  const url = new URL(request.url);
  const requestedPage = Number(url.searchParams.get("page") ?? "1");
  const requestedLimit = Number(url.searchParams.get("limit") ?? "20");
  if (!Number.isSafeInteger(requestedPage) || !Number.isSafeInteger(requestedLimit) || requestedPage < 1 || requestedPage > 100_000 || requestedLimit < 1) {
    return NextResponse.json({ error: "صفحه یا اندازهٔ فهرست معتبر نیست." }, { status: 400 });
  }
  const page = requestedPage;
  const limit = Math.min(100, Math.max(10, requestedLimit));
  const skip = (page - 1) * limit;

  // Parse filters
  const startDate = url.searchParams.get("startDate");
  const endDate = url.searchParams.get("endDate");
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
  const from = startDate ? new Date(dateOnly.test(startDate) ? `${startDate}T00:00:00+03:30` : startDate) : undefined;
  const to = endDate ? new Date(dateOnly.test(endDate) ? `${endDate}T23:59:59.999+03:30` : endDate) : undefined;
  if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime())) || (from && to && from > to)) {
    return NextResponse.json({ error: "بازهٔ تاریخ معتبر نیست." }, { status: 400 });
  }
  const actionType = url.searchParams.get("actionType");
  const userRole = url.searchParams.get("userRole");
  const search = url.searchParams.get("search")?.trim();
  if (search && search.length > 100) return NextResponse.json({ error: "عبارت جست‌وجو بیش از حد بلند است." }, { status: 400 });
  const sortBy = url.searchParams.get("sortBy") || "date";
  const sortOrder = url.searchParams.get("sortOrder") || "desc";

  // Build where clause
  const where: Prisma.AuditLogWhereInput = {};

  if (from || to) where.createdAt = { gte: from, lte: to };

  if (actionType && actionType !== "ALL") {
    where.action = actionType;
  }

  if (search) {
    where.OR = [
      { actor: { firstName: { contains: search, mode: "insensitive" } } },
      { actor: { lastName: { contains: search, mode: "insensitive" } } },
      { entityId: { contains: search, mode: "insensitive" } },
    ];
  }

  if (userRole && userRole !== "ALL") {
    if (!roles.has(userRole)) return NextResponse.json({ error: "نقش کاربر معتبر نیست." }, { status: 400 });
    where.actor = { role: userRole as UserRole };
  }

  const direction = sortOrder === "asc" ? "asc" : "desc";
  let orderBy: Prisma.AuditLogOrderByWithRelationInput = { createdAt: direction };
  if (sortBy === "action") {
    orderBy = { action: direction };
  } else if (sortBy === "user") {
    orderBy = { actor: { lastName: direction } };
  }

  const query = {
    where,
    include: { actor: { select: { firstName: true, lastName: true, role: true } } },
    orderBy: [orderBy, { id: "desc" }],
  } satisfies Prisma.AuditLogFindManyArgs;

  if (url.searchParams.get("format") === "csv") {
    const logs = await db.auditLog.findMany(query);
    const rows = [csvRow(["تاریخ و زمان", "کاربر", "نقش", "عملیات", "منبع", "جزئیات"])];
    for (const log of logs) {
      rows.push(csvRow([
        faDate(log.createdAt),
        log.actor ? `${log.actor.firstName} ${log.actor.lastName}` : "سیستم",
        ROLE_LABELS[log.actor?.role ?? "SYSTEM"],
        formatAction(log.action),
        getEntityLabel(log.entityType, log.entityId),
        JSON.stringify(log.metadata ?? {}),
      ]));
    }
    return new Response(`\uFEFF${rows.join("\r\n")}\r\n`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="audit-logs.csv"',
        "Cache-Control": "private, no-store",
      },
    });
  }

  const [logs, total] = await Promise.all([
    db.auditLog.findMany({ ...query, skip, take: limit }),
    db.auditLog.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return NextResponse.json({
    logs: logs.map((log) => ({
      id: log.id,
      actorId: log.actorId,
      actorName: log.actor ? `${log.actor.firstName} ${log.actor.lastName}` : "سیستم",
      actorRole: log.actor?.role || "SYSTEM",
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      metadata: log.metadata,
      createdAt: log.createdAt.toISOString(),
    })),
    pagination: { page, limit, total, totalPages },
  });
}
