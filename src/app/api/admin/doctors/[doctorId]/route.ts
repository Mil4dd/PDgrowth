import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseDoctorDetails } from "@/lib/doctor-details";

export async function PATCH(request: Request, { params }: { params: Promise<{ doctorId: string }> }) {
  const admin = await getCurrentUser();
  if (admin?.role !== "ADMIN") return Response.json({ error: "دسترسی مدیر لازم است." }, { status: 403 });
  const { doctorId } = await params;
  const parsed = parseDoctorDetails(await request.json().catch(() => null));
  if (!parsed.data) return Response.json({ error: parsed.error }, { status: 400 });
  const { phone, firstName, lastName, ...profile } = parsed.data;

  try {
    return await db.$transaction(async (tx) => {
      const doctor = await tx.user.findFirst({
        where: { id: doctorId, role: "DOCTOR", deletedAt: null, doctorProfile: { isNot: null } },
        select: { phone: true },
      });
      if (!doctor) return Response.json({ error: "حساب پزشک پیدا نشد." }, { status: 404 });
      const [phoneOwner, codeOwner] = await Promise.all([
        tx.user.findUnique({ where: { phone }, select: { id: true } }),
        tx.doctorProfile.findUnique({ where: { medicalCode: profile.medicalCode }, select: { userId: true } }),
      ]);
      if (phoneOwner && phoneOwner.id !== doctorId) return Response.json({ error: "این شماره برای حساب دیگری ثبت شده است." }, { status: 409 });
      if (codeOwner && codeOwner.userId !== doctorId) return Response.json({ error: "این کد نظام پزشکی برای پزشک دیگری ثبت شده است." }, { status: 409 });
      const phoneChanged = phone !== doctor.phone;
      await tx.user.update({
        where: { id: doctorId },
        data: { firstName, lastName, phone, phoneVerifiedAt: phoneChanged ? null : undefined, doctorProfile: { update: profile } },
      });
      if (phoneChanged) {
        const now = new Date();
        await tx.session.updateMany({ where: { userId: doctorId, revokedAt: null }, data: { revokedAt: now } });
        await tx.otpChallenge.updateMany({ where: { phone: { in: [doctor.phone, phone] }, consumedAt: null }, data: { consumedAt: now } });
      }
      await tx.auditLog.create({ data: { actorId: admin.id, action: "DOCTOR_DETAILS_UPDATED", entityType: "User", entityId: doctorId, metadata: { phoneChanged } } });
      return Response.json({ ok: true });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
    if (code === "P2002") return Response.json({ error: "شماره موبایل یا کد نظام پزشکی قبلاً ثبت شده است." }, { status: 409 });
    if (code === "P2034") return Response.json({ error: "اطلاعات هم‌زمان تغییر کرد. دوباره تلاش کنید." }, { status: 409 });
    throw error;
  }
}
