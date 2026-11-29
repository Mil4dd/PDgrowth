export const ACTION_TYPES: Record<string, string> = {
  AUTH_SIGNED_IN: "ورود به سامانه",
  AUTH_SIGNED_OUT: "خروج از سامانه",
  CASE_CREATED: "پرونده ایجاد شد",
  CASE_STATUS_CHANGED: "وضعیت پرونده تغییر یافت",
  CASE_DOCTOR_ASSIGNED: "پزشک به پرونده تعیین شد",
  CASE_DOCTOR_HISTORY_ACCESS_CHANGED: "دسترسی پزشک به ویزیت‌های قبلی تغییر کرد",
  CASE_SUPPORT_ASSIGNED: "پشتیبان به پرونده تعیین شد",
  CASE_SUPPORTERS_CHANGED: "تیم پشتیبانی پرونده تغییر کرد",
  CASE_SUPPORT_REASSIGNED: "پرونده به پشتیبان دیگری منتقل شد",
  PATIENT_CASE_APPROVED: "پرونده تأیید شد",
  DOCTOR_CREATED: "پزشک ایجاد شد",
  DOCTOR_DETAILS_UPDATED: "اطلاعات پزشک تغییر کرد",
  USER_CREATED: "کاربر ایجاد شد",
  USER_STATUS_CHANGED: "وضعیت کاربر تغییر یافت",
  MESSAGE_CREATED: "پیام ارسال شد",
  SUPPORT_ASSIGNED: "پشتیبانی تعیین شد",
  PORTAL_BANNER_UPDATED: "بنر پنل‌ها تغییر کرد",
  LOGIN_IMAGE_UPDATED: "تصویر صفحهٔ ورود تغییر کرد",
};

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: "مدیر",
  SUPPORT: "پشتیبان",
  DOCTOR: "پزشک",
  GUARDIAN: "والد",
  SYSTEM: "سیستم",
};

const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export function faDate(value: string | Date) {
  return dateFormatter.format(typeof value === "string" ? new Date(value) : value);
}

export function formatAction(action: string): string {
  return ACTION_TYPES[action] || action;
}

export function getEntityLabel(entityType: string, entityId: string | null): string {
  if (!entityId) return entityType;
  if (entityType === "PatientCase") return `پرونده ${entityId.slice(0, 8)}`;
  if (entityType === "User") return `کاربر ${entityId.slice(0, 8)}`;
  if (entityType === "CaseDoctor") return `تعیین پزشک`;
  if (entityType === "CaseSupport") return `تعیین پشتیبان`;
  return `${entityType} ${entityId.slice(0, 8)}`;
}
