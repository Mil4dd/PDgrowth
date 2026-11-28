const dayMs = 86_400_000;
const calendar = new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", {
  year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC",
});

export function persianDateParts(date: Date) {
  const parts = calendar.formatToParts(date);
  const read = (type: "year" | "month" | "day") => Number(parts.find((part) => part.type === type)?.value);
  return { year: read("year"), month: read("month"), day: read("day") };
}

function monthStart(year: number, month: number) {
  let low = Date.UTC(year + 621, 2, 18) / dayMs;
  let high = low + 370;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const parts = persianDateParts(new Date(middle * dayMs));
    if (parts.year * 12 + parts.month < year * 12 + month) low = middle + 1;
    else high = middle;
  }
  return low;
}

export function persianMonthDays(year: number, month: number) {
  const next = month === 12 ? monthStart(year + 1, 1) : monthStart(year, month + 1);
  return next - monthStart(year, month);
}

export function persianToIso(year: number, month: number, day: number) {
  if (month < 1 || month > 12 || day < 1 || day > persianMonthDays(year, month)) return "";
  return new Date((monthStart(year, month) + day - 1) * dayMs).toISOString().slice(0, 10);
}
