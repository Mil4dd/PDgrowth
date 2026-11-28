import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, hasPassword, rolePath } from "@/lib/auth";
import { SetPasswordForm } from "@/components/auth/set-password-form";

const roleNames = { ADMIN: "مدیر سامانه", SUPPORT: "پشتیبان بیمار", DOCTOR: "پزشک", GUARDIAN: "والد یا سرپرست" } as const;

export default async function PanelPage({ params }: { params: Promise<{ role: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { role } = await params;
  if (rolePath(user.role) !== `/panel/${role}`) redirect(rolePath(user.role));
  return <main className="panel-placeholder"><div><span className="panel-logo">PDgrowth</span><h1>پنل {roleNames[user.role]}</h1><p>ورود شما با شماره <bdi>{user.phone}</bdi> با موفقیت انجام شد.</p>{!await hasPassword(user.id) ? <SetPasswordForm /> : <p>ورود با رمز ثابت برای حساب شما فعال است.</p>}<p>در مرحله بعد، داشبورد و اطلاعات اختصاصی این نقش را می‌سازیم.</p><Link href="/">صفحه اصلی</Link></div></main>;
}
