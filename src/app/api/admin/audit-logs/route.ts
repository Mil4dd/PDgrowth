import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(request: Request) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") {
    return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 403 });
  }

  const url = new URL(request.url);
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1"));
  const limit = Math.min(100, Math.max(10, parseInt(url.searchParams.get("limit") || "20")));
  const skip = (page - 1) * limit;

  // Parse filters
  const startDate = url.searchParams.get("startDate");
  const endDate = url.searchParams.get("endDate");
  const actionType = url.searchParams.get("actionType");
  const userRole = url.searchParams.get("userRole");
  const search = url.searchParams.get("search");
  const sortBy = url.searchParams.get("sortBy") || "date";
  const sortOrder = url.searchParams.get("sortOrder") || "desc";

  // Build where clause
  const where: any = {};

  if (startDate) {
    where.createdAt = { gte: new Date(startDate) };
  }
  if (endDate) {
    if (where.createdAt) {
      where.createdAt.lte = new Date(endDate);
    } else {
      where.createdAt = { lte: new Date(endDate) };
    }
  }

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
    where.actor = {
      ...(where.actor || {}),
      role: userRole,
    };
  }

  // Build order by
  let orderBy: any = { createdAt: sortOrder === "asc" ? "asc" : "desc" };
  if (sortBy === "action") {
    orderBy = { action: sortOrder === "asc" ? "asc" : "desc" };
  } else if (sortBy === "user") {
    orderBy = { actor: { lastName: sortOrder === "asc" ? "asc" : "desc" } };
  }

  const [logs, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      include: {
        actor: { select: { id: true, firstName: true, lastName: true, role: true } },
      },
      orderBy,
      skip,
      take: limit,
    }),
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
