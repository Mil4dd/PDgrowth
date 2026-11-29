const labels = {
  list: "در حال دریافت فهرست پرونده‌ها",
  thread: "در حال دریافت پیام‌ها",
  requests: "در حال دریافت درخواست‌های تماس",
};

export function LoadingSkeleton({ variant, decorative = false, label }: {
  variant: keyof typeof labels;
  decorative?: boolean;
  label?: string;
}) {
  const rows = variant === "requests" ? [0, 1] : [0, 1, 2];

  return (
    <div
      className={`portal-skeleton portal-skeleton--${variant}`}
      role={decorative ? undefined : "status"}
      aria-label={decorative ? undefined : label ?? labels[variant]}
      aria-hidden={decorative || undefined}
    >
      {rows.map((row) => (
        <div className="portal-skeleton-row" key={row} aria-hidden="true">
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}
