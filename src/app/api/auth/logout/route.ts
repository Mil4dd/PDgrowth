import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, getCurrentUser, hashSecret } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const user = await getCurrentUser();
  if (token) await db.session.updateMany({ where: { tokenHash: hashSecret(token), revokedAt: null }, data: { revokedAt: new Date() } });
  if (user) await db.auditLog.create({ data: { actorId: user.id, action: "AUTH_SIGNED_OUT", entityType: "User", entityId: user.id } });
  cookieStore.delete(SESSION_COOKIE);
  return NextResponse.json({ redirectTo: "/login" });
}
