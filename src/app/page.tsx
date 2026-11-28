import Image from "next/image";
import Link from "next/link";

const steps = [
  { number: "۱", title: "تأیید شماره همراه", text: "ورود امن با رمز یک‌بارمصرف" },
  { number: "۲", title: "ثبت اطلاعات کودک", text: "ساخت پرونده توسط والد یا سرپرست" },
  { number: "۳", title: "همراهی تیم درمان", text: "گفت‌وگو با پزشک و تیم پشتیبانی" },
];

export default function HomePage() {
  return (
    <main>
      <header className="site-header">
        <Link className="brand" href="/" aria-label="صفحه اصلی PDgrowth">
          <span className="brand-mark"><Image src="/brand-logo" alt="" width={42} height={42} priority /></span>
          <span><strong>PDgrowth</strong><small>همراه مسیر رشد</small></span>
        </Link>
        <Link className="text-link" href="/login">ورود به حساب</Link>
      </header>

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-content">
          <span className="eyebrow">مرکز پشتیبانی بیمار PDgrowth</span>
          <h1 id="hero-title">در مسیر درمان کودک، تنها نیستید.</h1>
          <p>سؤال‌های خود را با پزشک و تیم پشتیبانی در میان بگذارید و همه پیگیری‌ها را در یک پرونده امن و منظم ببینید.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/register">شروع ثبت‌نام</Link>
            <Link className="button button-secondary" href="/login">قبلاً ثبت‌نام کرده‌ام</Link>
          </div>
          <p className="security-note">شماره همراه شما با رمز یک‌بارمصرف تأیید می‌شود و اطلاعات پرونده روی دستگاه ذخیره نمی‌شود.</p>
        </div>

        <aside className="journey-card" aria-label="مراحل شروع استفاده">
          <div className="card-heading"><span>شروع ساده و امن</span><span className="status-dot">فعال</span></div>
          <ol>{steps.map((step) => (
            <li key={step.number}><span className="step-number">{step.number}</span><span><strong>{step.title}</strong><small>{step.text}</small></span></li>
          ))}</ol>
        </aside>
      </section>

      <section className="trust-strip" aria-label="امکانات سامانه">
        <div><strong>ارتباط مستقیم</strong><span>با پزشک کودک</span></div>
        <div><strong>پیگیری منظم</strong><span>توسط تیم پشتیبانی</span></div>
        <div><strong>پرونده یکپارچه</strong><span>با تاریخچه اقدامات</span></div>
      </section>
    </main>
  );
}
