export const defaultGuardianContent = {
  faq: [
    { title: "اگر یک نوبت تزریق فراموش شد، چه کار کنیم؟", text: "دوز را دو برابر نکنید و برای جبران، برنامه را خودسرانه تغییر ندهید. با پزشک معالج یا تیم پشتیبانی تماس بگیرید و زمان نوبت فراموش‌شده را اعلام کنید." },
    { title: "دارو را طبق چه دوز و برنامه‌ای استفاده کنیم؟", text: "فقط از دوز و برنامه‌ای پیروی کنید که پزشک برای همین بیمار تعیین کرده است. دوز، زمان یا روش مصرف را بدون نظر پزشک تغییر ندهید و دارو را با فرد دیگری به اشتراک نگذارید." },
    { title: "دارو و وسیله تزریق را چگونه نگهداری کنیم؟", text: "شرایط نگهداری به شکل دارویی و دستورالعمل همان محصول بستگی دارد. بروشور داخل بسته و راهنمای داروساز را ملاک قرار دهید؛ اگر محصول در دمای نامناسب مانده یا ظاهر آن تغییر کرده، پیش از مصرف با داروساز یا پشتیبانی مشورت کنید." },
    { title: "چه زمانی باید برای پیگیری یا آزمایش مراجعه کنیم؟", text: "زمان و نوع پیگیری را پزشک مشخص می‌کند. ویزیت‌ها و آزمایش‌های برنامه‌ریزی‌شده را انجام دهید و نتیجه‌ها را برای بررسی پزشک نگه دارید؛ این پنل جایگزین ویزیت نیست." },
    { title: "اگر محل تزریق قرمز یا دردناک شد چه کنم؟", text: "واکنش‌های محل تزریق را ثبت کنید و اگر شدید، رو به گسترش یا ماندگار است با پزشک تماس بگیرید. برای تنگی نفس، تورم صورت یا گلو، یا واکنش حساسیتی شدید، فوراً کمک اورژانسی بگیرید." },
    { title: "آیا می‌توانم دارو را به بیمار دیگری بدهم؟", text: "خیر. دارو فقط برای بیماری است که برای او تجویز شده است. در دسترس بودن دارو یا شباهت علائم دلیل استفاده‌ی فرد دیگر نیست." },
  ],
  progress: [
    { title: "معرفی توسط پزشک ثبت شد", text: "پرونده برای پشتیبانی ارسال شد" },
    { title: "تماس اولیه انجام شد", text: "راهنمای ورود به پنل ارائه شد" },
    { title: "تکمیل راهنمای شروع درمان", text: "در انتظار ثبت درخواست یا راهنمایی شما" },
  ],
  warnings: [
    "سردرد شدید یا مداوم، به‌ویژه همراه با تاری/تغییر دید، تهوع یا استفراغ",
    "لنگش یا درد تازه در لگن یا زانو در کودک",
    "درد شدید و مداوم شکم",
    "کهیر گسترده، تورم صورت/لب/زبان یا دشواری تنفس",
  ],
  warningNote: "برای دشواری تنفس یا واکنش حساسیتی شدید، فوراً با اورژانس تماس بگیرید. در سایر موارد هشدار، همان روز با پزشک معالج تماس بگیرید. تغییر یا قطع درمان فقط طبق دستور پزشک.",
  faqNote: "پاسخ‌ها راهنمای عمومی‌اند و جایگزین دستور پزشک یا بروشور رسمی محصول نمی‌شوند. محتوای نهایی باید با بروشور تأییدشده‌ی PD Growth و نظر مسئول پزشکی شرکت تطبیق داده شود.",
  footer: "اطلاعات این پنل محرمانه است. در شرایط اضطراری از سامانه پیام‌رسان استفاده نکنید.",
};

export type GuardianContent = typeof defaultGuardianContent;

function isText(value: unknown, max: number): value is string {
  return typeof value === "string" && Boolean(value.trim()) && value.length <= max;
}

export function parseGuardianContent(value: unknown): GuardianContent | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  const isEntries = (entries: unknown): entries is GuardianContent["faq"] =>
    Array.isArray(entries) && entries.length <= 30 && entries.every((item) => item && isText(item.title, 200) && isText(item.text, 2500));
  if (!isEntries(data.faq) || !isEntries(data.progress) ||
      !Array.isArray(data.warnings) || data.warnings.length > 30 || !data.warnings.every((item) => isText(item, 500)) ||
      !isText(data.warningNote, 2500) || !isText(data.faqNote, 2500) || !isText(data.footer, 500)) return null;
  return { faq: data.faq.map(({title,text}) => ({title,text})), progress: data.progress.map(({title,text}) => ({title,text})),
    warnings: data.warnings, warningNote: data.warningNote, faqNote: data.faqNote, footer: data.footer };
}
