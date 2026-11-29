"use client";

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { persianDateParts, persianMonthDays, persianToIso } from "@/lib/persian-calendar";

const months = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const weekdays = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const digits = new Intl.NumberFormat("fa-IR", { useGrouping: false });
const clockDigits = new Intl.NumberFormat("fa-IR", { useGrouping: false, minimumIntegerDigits: 2 });
const dateFormat = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "long", timeZone: "UTC" });
const tehranDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" });
const range = (length: number) => Array.from({ length }, (_, index) => index);
const pad = (value: string) => value.padStart(2, "0");
const shiftDate = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);

type Month = { year: number; month: number };
type Selection = { date: string; hour: string; minute: string };
const emptySelection: Selection = { date: "", hour: "", minute: "" };

function monthIndex({ year, month }: Month) {
  return year * 12 + month - 1;
}

function monthFromIndex(index: number): Month {
  return { year: Math.floor(index / 12), month: index % 12 + 1 };
}

function CalendarIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3.5" y="5.5" width="17" height="15" rx="2.5" />
    <path d="M7.5 3.5v4m9-4v4m-13 3h17m-12 4h1m4 0h1m-6 3h1" />
  </svg>;
}

export function PersianDatePicker({ label, name, required = false, kind = "date", initialDate = "", onChange }: {
  label: string;
  name?: string;
  required?: boolean;
  kind?: "date" | "birth" | "follow-up" | "visit";
  initialDate?: string;
  onChange?: (value: string) => void;
}) {
  const id = useId();
  const popover = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const focusDay = useRef(false);
  const withTime = kind === "follow-up";
  const today = tehranDay.format(new Date());
  const current = persianDateParts(new Date(today));
  const minimum = kind === "birth" ? "2000-01-01" : withTime ? today : persianToIso(current.year - 25, 1, 1);
  const maximum = kind === "birth" || kind === "visit" ? today : persianToIso(current.year + 10, 12, persianMonthDays(current.year + 10, 12));
  const first = persianDateParts(new Date(minimum));
  const last = persianDateParts(new Date(maximum));
  const firstMonth = monthIndex(first);
  const lastMonth = monthIndex(last);

  const [selected, setSelected] = useState(() => ({ ...emptySelection, date: initialDate }));
  const [draft, setDraft] = useState(emptySelection);
  const [view, setView] = useState<Month>(current);
  const [activeDay, setActiveDay] = useState(today);
  const [jump, setJump] = useState(false);
  const [open, setOpen] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const index = monthIndex(view);
  const start = persianToIso(view.year, view.month, 1);
  const offset = (new Date(start).getUTCDay() + 1) % 7;
  const length = persianMonthDays(view.year, view.month);
  const canPick = (date: string) => date >= minimum && date <= maximum;

  function position() {
    const panel = popover.current;
    const button = trigger.current;
    if (!panel || !button || !panel.matches(":popover-open")) return;
    const rect = button.getBoundingClientRect();
    const viewportHeight = document.documentElement.clientHeight;
    const viewportWidth = document.documentElement.clientWidth;
    const gap = 8;
    const panelHeight = panel.offsetHeight;
    const left = Math.max(12, Math.min(rect.right - panel.offsetWidth, viewportWidth - panel.offsetWidth - 12));
    const above = rect.bottom + gap + panelHeight > viewportHeight - 12 && rect.top > viewportHeight - rect.bottom;
    const top = Math.max(12, Math.min(above ? rect.top - gap - panelHeight : rect.bottom + gap, viewportHeight - panelHeight - 12));
    panel.style.top = `${top}px`;
    panel.style.left = `${left}px`;
  }

  useLayoutEffect(() => {
    if (!open) return;
    position();
    if (focusDay.current) {
      popover.current?.querySelector<HTMLButtonElement>(`[data-day="${activeDay}"]`)?.focus({ preventScroll: true });
      focusDay.current = false;
    }
  }, [open, view, activeDay, jump, draft.date]);

  useLayoutEffect(() => {
    if (!open) return;
    window.addEventListener("resize", position);
    document.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      document.removeEventListener("scroll", position, true);
    };
  }, [open]);

  function openCalendar() {
    const panel = popover.current;
    if (!panel || panel.matches(":popover-open")) return;
    const date = selected.date || today;
    setDraft(selected);
    setView(persianDateParts(new Date(date)));
    setActiveDay(date);
    setJump(false);
    focusDay.current = true;
    panel.showPopover();
    setOpen(true);
    position();
  }

  function closeCalendar() {
    popover.current?.hidePopover();
    setOpen(false);
    trigger.current?.focus();
  }

  function commit(next: Selection) {
    setSelected(next);
    setInvalid(false);
    onChange?.(next.date);
    closeCalendar();
  }

  function chooseDay(date: string) {
    if (!canPick(date)) return;
    if (withTime) setDraft({ ...draft, date });
    else commit({ ...emptySelection, date });
  }

  function changeMonth(next: Month) {
    const bounded = monthFromIndex(Math.max(firstMonth, Math.min(lastMonth, monthIndex(next))));
    const date = persianToIso(bounded.year, bounded.month, 1);
    setView(bounded);
    setActiveDay(date < minimum ? minimum : date);
  }

  function moveDay(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const moves: Record<string, number> = { ArrowLeft: 1, ArrowRight: -1, ArrowUp: -7, ArrowDown: 7 };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    const next = shiftDate(date, move);
    if (!canPick(next)) return;
    const nextView = persianDateParts(new Date(next));
    if (monthIndex(nextView) !== index) setView(nextView);
    focusDay.current = true;
    setActiveDay(next);
  }

  const value = withTime && selected.date ? `${selected.date}T${pad(selected.hour)}:${pad(selected.minute)}:00+03:30` : selected.date;
  const caption = selected.date
    ? dateFormat.format(new Date(selected.date)) + (withTime ? `، ${clockDigits.format(+selected.hour)}:${clockDigits.format(+selected.minute)}` : "")
    : "";
  const selectedDay = withTime ? draft.date : selected.date;

  return <div className="persian-date-picker" dir="rtl">
    <button ref={trigger} type="button" className="persian-date-trigger" aria-haspopup="dialog"
      aria-expanded={open} aria-controls={id} data-invalid={invalid}
      aria-describedby={invalid ? `${id}-error` : undefined}
      onClick={() => { if (open) closeCalendar(); else openCalendar(); }}>
      <CalendarIcon />
      <span className="persian-date-label">{label}</span>
      {caption ? <span className="persian-date-caption">{caption}</span> : null}
    </button>
    {name ? <input type="hidden" name={name} value={value} /> : null}
    {required ? <input className="persian-date-validation" type="text" tabIndex={-1} aria-hidden="true"
      required value={value} onChange={() => undefined} onInvalid={(event) => {
        event.preventDefault();
        setInvalid(true);
        openCalendar();
      }} /> : null}
    {invalid ? <small id={`${id}-error`} role="alert" className="persian-date-error">لطفاً تاریخ را انتخاب کنید.</small> : null}
    <div ref={popover} id={id} className="persian-date-panel" popover="auto" role="dialog" dir="rtl" aria-label={label}
      onToggle={(event) => setOpen(event.newState === "open")}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        closeCalendar();
      }}>
      <div className="persian-date-header">
        <button type="button" dir="ltr" className="persian-date-nav" aria-label="ماه قبل" disabled={index <= firstMonth}
          onClick={() => changeMonth(monthFromIndex(index - 1))}>›</button>
        <button type="button" className="persian-date-month" aria-expanded={jump}
          aria-label={`${months[view.month - 1]} ${digits.format(view.year)}، انتخاب ماه و سال`}
          onClick={() => setJump(!jump)}>
          {months[view.month - 1]} {digits.format(view.year)} <span aria-hidden="true" className="persian-date-chevron" />
        </button>
        <button type="button" dir="ltr" className="persian-date-nav" aria-label="ماه بعد" disabled={index >= lastMonth}
          onClick={() => changeMonth(monthFromIndex(index + 1))}>‹</button>
      </div>
      {jump ? <div className="persian-date-jump">
        <label>سال<select value={view.year} onChange={(event) => changeMonth({ ...view, year: +event.target.value })}>
          {range(last.year - first.year + 1).reverse().map((year) => <option key={year} value={first.year + year}>{digits.format(first.year + year)}</option>)}
        </select></label>
        <div className="persian-date-months">
          {months.map((month, i) => <button key={month} type="button" aria-pressed={view.month === i + 1}
            disabled={view.year * 12 + i < firstMonth || view.year * 12 + i > lastMonth}
            onClick={() => { changeMonth({ year: view.year, month: i + 1 }); focusDay.current = true; setJump(false); }}>{month}</button>)}
        </div>
      </div> : <>
        <div className="persian-date-week" aria-hidden="true">
          {weekdays.map((day) => <abbr key={day} title={day}>{day === "دوشنبه" ? "د" : day === "چهارشنبه" ? "چ" : day[0]}</abbr>)}
        </div>
        <div className="persian-date-days" aria-label="روزهای ماه">
          {range(Math.ceil((offset + length) / 7) * 7).map((cell) => {
            const day = cell - offset + 1;
            if (day < 1 || day > length) return <span key={cell} aria-hidden="true" />;
            const date = shiftDate(start, day - 1);
            return <button key={cell} type="button" data-day={date} tabIndex={date === activeDay ? 0 : -1}
              aria-label={dateFormat.format(new Date(date))} aria-current={date === today ? "date" : undefined}
              aria-pressed={date === selectedDay} disabled={!canPick(date)}
              onFocus={() => setActiveDay(date)} onKeyDown={(event) => moveDay(event, date)} onClick={() => chooseDay(date)}>
              {digits.format(day)}
            </button>;
          })}
        </div>
      </>}
      {withTime && !jump && draft.date ? <div className="persian-date-time">
        <label>ساعت<select value={draft.hour} onChange={(event) => setDraft({ ...draft, hour: event.target.value })}>
          <option value="">—</option>
          {range(24).map((hour) => <option key={hour} value={hour}>{clockDigits.format(hour)}</option>)}
        </select></label>
        <label>دقیقه<select value={draft.minute} onChange={(event) => setDraft({ ...draft, minute: event.target.value })}>
          <option value="">—</option>
          {range(60).map((minute) => <option key={minute} value={minute}>{clockDigits.format(minute)}</option>)}
        </select></label>
      </div> : null}
      <div className="persian-date-actions">
        <button type="button" onClick={() => { setJump(false); changeMonth(current); chooseDay(today); }}>امروز</button>
        {selected.date && !required ? <button type="button" onClick={() => commit(emptySelection)}>پاک‌کردن</button> : null}
        {withTime ? <button className="persian-date-apply" type="button" disabled={!draft.date || !draft.hour || !draft.minute}
          onClick={() => commit(draft)}>ثبت زمان</button> : null}
      </div>
    </div>
  </div>;
}
