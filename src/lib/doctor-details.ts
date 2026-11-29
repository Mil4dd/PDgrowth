import { normalizePhone } from "@/lib/auth";
import { toLatinDigits } from "@/lib/case-doctor";

function text(value: unknown) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function parseDoctorDetails(input: Record<string, unknown> | null) {
  const phone = normalizePhone(text(input?.phone));
  const firstName = text(input?.firstName).slice(0, 60);
  const lastName = text(input?.lastName).slice(0, 80);
  const medicalCode = toLatinDigits(text(input?.medicalCode));
  const specialty = text(input?.specialty).slice(0, 80) || null;
  const clinicAddress = text(input?.clinicAddress) || null;

  if (!phone) return { error: "شماره موبایل پزشک معتبر نیست." } as const;
  if (!firstName || !lastName) return { error: "نام و نام خانوادگی پزشک را وارد کنید." } as const;
  if (!/^\d{4,10}$/.test(medicalCode)) return { error: "کد نظام پزشکی باید بین ۴ تا ۱۰ رقم باشد." } as const;
  if (clinicAddress && clinicAddress.length > 500) return { error: "آدرس مطب باید حداکثر ۵۰۰ نویسه باشد." } as const;
  return { data: { phone, firstName, lastName, medicalCode, specialty, clinicAddress } } as const;
}
