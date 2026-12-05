import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  Keyboard,
  Printer,
  Trash2,
  XCircle,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { DayStatus, PersonalDayEntry, PersonalProfile } from '../types';
import { api } from '../utils/api';
import { DayKeyboardModal } from './DayKeyboardModal';

const MONTHS = [
  { name: 'January', gradient: 'from-cyan-600/80 to-blue-700/85 border-cyan-300/45' },
  { name: 'February', gradient: 'from-blue-600/80 to-indigo-700/85 border-blue-300/45' },
  { name: 'March', gradient: 'from-indigo-600/80 to-violet-700/85 border-indigo-300/45' },
  { name: 'April', gradient: 'from-violet-600/80 to-purple-700/85 border-violet-300/45' },
  { name: 'May', gradient: 'from-fuchsia-600/80 to-pink-700/85 border-fuchsia-300/45' },
  { name: 'June', gradient: 'from-rose-600/80 to-orange-600/85 border-rose-300/45' },
  { name: 'July', gradient: 'from-amber-500/85 to-orange-700/85 border-amber-300/45' },
  { name: 'August', gradient: 'from-emerald-500/85 to-teal-700/85 border-emerald-300/45' },
  { name: 'September', gradient: 'from-teal-500/85 to-cyan-700/85 border-teal-300/45' },
  { name: 'October', gradient: 'from-sky-500/85 to-blue-700/85 border-sky-300/45' },
  { name: 'November', gradient: 'from-purple-600/85 to-fuchsia-700/85 border-purple-300/45' },
  { name: 'December', gradient: 'from-pink-600/85 to-rose-700/85 border-pink-300/45' },
];

interface PersonalMonthSheetProps {
  profile: PersonalProfile;
  entries: PersonalDayEntry[];
  onProfileChange: (next: PersonalProfile) => void;
  onEntriesChange: (next: PersonalDayEntry[]) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function PersonalMonthSheet({
  profile,
  entries,
  onProfileChange,
  onEntriesChange,
  onNotify,
}: PersonalMonthSheetProps) {
  const [selectedYear, setSelectedYear] = useState<number>(profile.selectedYear || 2027);
  // Default to August (index 7) or current month
  const [selectedMonth, setSelectedMonth] = useState<number>(7);
  const [modalTarget, setModalTarget] = useState<{
    dateStr: string;
    focusField: 'overtime' | 'notes';
  } | null>(null);
  const [savingDate, setSavingDate] = useState<string | null>(null);

  const monthInfo = MONTHS[selectedMonth];
  const monthNumStr = String(selectedMonth + 1).padStart(2, '0');
  const monthPrefix = `${selectedYear}-${monthNumStr}`;
  const daysInMonth = useMemo(
    () => new Date(selectedYear, selectedMonth + 1, 0).getDate(),
    [selectedYear, selectedMonth],
  );

  const entryMap = useMemo(() => {
    const map = new Map<string, PersonalDayEntry>();
    for (const item of entries) {
      map.set(item.date, item);
    }
    return map;
  }, [entries]);

  const monthDays = useMemo(() => {
    return Array.from({ length: daysInMonth }, (_, idx) => {
      const day = idx + 1;
      const dayStr = String(day).padStart(2, '0');
      const dateStr = `${monthPrefix}-${dayStr}`;
      const weekday = new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-US', {
        weekday: 'short',
      });
      const entry = entryMap.get(dateStr) || null;
      return { day, dayStr, dateStr, weekday, entry };
    });
  }, [daysInMonth, monthPrefix, entryMap]);

  const monthSummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let overtime = 0;
    for (const d of monthDays) {
      if (d.entry?.status === 'PRESENT') present += 1;
      if (d.entry?.status === 'ABSENT') absent += 1;
      overtime += d.entry?.overtimeHours || 0;
    }
    return {
      present,
      absent,
      overtime: Math.round(overtime * 100) / 100,
    };
  }, [monthDays]);

  const monthCardStats = useMemo(() => {
    return MONTHS.map((_, idx) => {
      const prefix = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
      let p = 0;
      let a = 0;
      let ot = 0;
      for (const e of entries) {
        if (e.date.startsWith(prefix)) {
          if (e.status === 'PRESENT') p += 1;
          else if (e.status === 'ABSENT') a += 1;
          ot += e.overtimeHours;
        }
      }
      return { p, a, ot: Math.round(ot * 100) / 100 };
    });
  }, [entries, selectedYear]);

  const handleYearChange = async (yearVal: number) => {
    if (yearVal < 2000 || yearVal > 2099) return;
    setSelectedYear(yearVal);
    try {
      const res = await api.saveProfile({
        name: profile.name,
        role: profile.role,
        mobile: profile.mobile,
        selectedYear: yearVal,
      });
      onProfileChange(res.profile);
    } catch {
      // Keep local year responsive even if offline temporarily
    }
  };

  const upsertDay = async (payload: {
    date: string;
    status: DayStatus;
    overtimeHours: number;
    notes: string;
  }) => {
    setSavingDate(payload.date);
    try {
      const res = await api.saveEntry(payload);
      const filtered = entries.filter((e) => e.date !== payload.date);
      onEntriesChange(res.entry ? [...filtered, res.entry] : filtered);
      onNotify(`Saved ${payload.date} (${payload.status}, ${payload.overtimeHours} hrs OT).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save entry.', 'error');
    } finally {
      setSavingDate(null);
    }
  };

  const handleQuickStatus = async (dateStr: string, nextStatus: 'PRESENT' | 'ABSENT') => {
    const existing = entryMap.get(dateStr);
    await upsertDay({
      date: dateStr,
      status: nextStatus,
      overtimeHours: existing?.overtimeHours || 0,
      notes: existing?.notes || '',
    });
  };

  const handleClearDay = async (dateStr: string) => {
    setSavingDate(dateStr);
    try {
      await api.deleteEntry(dateStr);
      onEntriesChange(entries.filter((e) => e.date !== dateStr));
      onNotify(`Cleared entry for ${dateStr}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to clear entry.', 'error');
    } finally {
      setSavingDate(null);
    }
  };

  const exportExcel = () => {
    const rows = monthDays.map((d) => ({
      Date: d.dateStr,
      Day: d.weekday,
      Name: profile.name || 'Personal',
      Status: d.entry?.status || 'UNMARKED',
      'Overtime Hours': d.entry?.overtimeHours || 0,
      Notes: d.entry?.notes || '',
    }));

    const yearlyRows = MONTHS.map((m, idx) => ({
      Month: `${m.name} ${selectedYear}`,
      'Present Days': monthCardStats[idx].p,
      'Absent Days': monthCardStats[idx].a,
      'Overtime Hours': monthCardStats[idx].ot,
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(rows),
      `${monthInfo.name.slice(0, 3)} ${selectedYear}`,
    );
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(yearlyRows), `${selectedYear} Summary`);
    XLSX.writeFile(wb, `CETHAR_PA_${monthInfo.name}_${selectedYear}.xlsx`);
    onNotify(`Exported ${monthInfo.name} ${selectedYear} Excel sheet.`);
  };

  const exportPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    doc.setFontSize(16);
    doc.text(
      `CETHAR P+A — ${profile.name || 'Personal'} (${monthInfo.name} ${selectedYear})`,
      40,
      40,
    );
    doc.setFontSize(10);
    doc.text(
      `Present: ${monthSummary.present} days   |   Absent: ${monthSummary.absent} days   |   Total Overtime: ${monthSummary.overtime.toFixed(2)} hrs`,
      40,
      60,
    );

    autoTable(doc, {
      head: [['Date', 'Day', 'Status', 'Overtime (hrs)', 'Notes']],
      body: monthDays.map((d) => [
        d.dateStr,
        d.weekday,
        d.entry?.status || '-',
        d.entry?.overtimeHours ? d.entry.overtimeHours.toFixed(2) : '0.00',
        d.entry?.notes || '-',
      ]),
      startY: 76,
      styles: { fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: [59, 130, 246] },
    });

    doc.save(`CETHAR_PA_${monthInfo.name}_${selectedYear}.pdf`);
    onNotify(`Downloaded ${monthInfo.name} ${selectedYear} PDF report.`);
  };

  return (
    <div className="space-y-6">
      {/* Year 2027 & 12-Month Colourful 3D Selector */}
      <section className="glass-3d-panel no-print rounded-2xl p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              {profile.name ? `${profile.name} · ` : ''}
              <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 bg-clip-text text-transparent">
                {selectedYear} 12-Month Line Sheet
              </span>
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              Kisi bhi mahine par click karein, phir kisi bhi tarikh (1–{daysInMonth}) par click karke 3D keyboard se Absent, Present aur Overtime likhein.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-2 rounded-xl border border-cyan-400/40 bg-slate-950/90 px-3.5 py-2 text-xs font-semibold text-slate-200">
              <span>Year</span>
              <input
                type="number"
                min={2000}
                max={2099}
                value={selectedYear}
                onChange={(e) => void handleYearChange(Number(e.target.value))}
                className="font-mono-tabular w-16 bg-transparent text-sm font-bold text-cyan-300 focus:outline-none"
              />
            </label>

            <button
              type="button"
              onClick={exportExcel}
              className="btn-3d-silver flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-emerald-300 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={exportPdf}
              className="btn-3d-silver flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-cyan-300 whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-3d-blue flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* 12 Colourful 3D Month Buttons */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
          {MONTHS.map((m, idx) => {
            const stat = monthCardStats[idx];
            const isSelected = selectedMonth === idx;
            return (
              <button
                key={m.name}
                type="button"
                onClick={() => setSelectedMonth(idx)}
                className={`card-3d-interactive rounded-xl border p-3 text-left transition-all ${
                  isSelected
                    ? `bg-gradient-to-br ${m.gradient} ring-2 ring-white/75 shadow-lg`
                    : 'border-indigo-400/20 bg-slate-950/80 hover:border-cyan-400/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-white">{m.name}</span>
                  <span className="font-mono-tabular text-[11px] text-white/80">
                    {selectedYear}
                  </span>
                </div>
                <div className="font-mono-tabular mt-1.5 text-[11px] text-slate-100/90">
                  {stat.p}P · {stat.a}A · {stat.ot}h
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Month Summary */}
      <section className="glass-3d-panel print-only-clean rounded-2xl p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              {monthInfo.name} {selectedYear} — Days 1 to {daysInMonth}
            </h2>
            <p className="text-xs text-slate-300">
              {profile.name ? `Name: ${profile.name} · ` : ''}Straight-line box view · Click any day box to open the keyboard
            </p>
          </div>
          <div className="font-mono-tabular flex flex-wrap items-center gap-4 text-sm font-bold">
            <span className="text-emerald-300">Present: {monthSummary.present}</span>
            <span className="text-rose-300">Absent: {monthSummary.absent}</span>
            <span className="text-amber-300">Overtime: {monthSummary.overtime.toFixed(2)} hrs</span>
          </div>
        </div>
      </section>

      {/* Straight-Line Box-Box Line-by-Line Interface (Day 1 to 28/30/31) */}
      <section className="glass-3d-panel print-only-clean rounded-2xl p-4 sm:p-6">
        <div className="space-y-2.5">
          {monthDays.map((d) => {
            const status = d.entry?.status || 'UNMARKED';
            const otHours = d.entry?.overtimeHours || 0;
            const noteText = d.entry?.notes || '';
            const busy = savingDate === d.dateStr;

            return (
              <div
                key={d.dateStr}
                className="line-box-3d flex flex-col gap-2.5 rounded-xl p-2.5 md:flex-row md:items-center md:gap-3"
              >
                {/* Box 1: Date Box (Click opens keyboard) */}
                <button
                  type="button"
                  onClick={() => setModalTarget({ dateStr: d.dateStr, focusField: 'overtime' })}
                  className={`flex shrink-0 items-center gap-3 rounded-lg border px-3.5 py-2 text-left transition-colors md:w-44 ${
                    status === 'PRESENT'
                      ? 'border-emerald-400/45 bg-emerald-950/50'
                      : status === 'ABSENT'
                        ? 'border-rose-400/45 bg-rose-950/50'
                        : 'border-indigo-400/25 bg-slate-900/90 hover:border-cyan-400/60'
                  }`}
                >
                  <span className="font-mono-tabular text-lg font-extrabold text-white">
                    {d.dayStr}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-cyan-200">
                      {monthInfo.name.slice(0, 3)} {selectedYear}
                    </div>
                    <div className="text-[11px] text-slate-400">{d.weekday}</div>
                  </div>
                </button>

                {/* Box 2: Present & Absent Straight-Line Toggle Boxes */}
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleQuickStatus(d.dateStr, 'PRESENT')}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white whitespace-nowrap ${
                      status === 'PRESENT'
                        ? 'btn-3d-present ring-2 ring-emerald-200'
                        : 'btn-3d-silver opacity-75 hover:opacity-100'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>PRESENT</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleQuickStatus(d.dateStr, 'ABSENT')}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white whitespace-nowrap ${
                      status === 'ABSENT'
                        ? 'btn-3d-absent ring-2 ring-rose-200'
                        : 'btn-3d-silver opacity-75 hover:opacity-100'
                    }`}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>ABSENT</span>
                  </button>
                </div>

                {/* Box 3: Overtime Box (Click opens keyboard directly on Overtime) */}
                <button
                  type="button"
                  onClick={() => setModalTarget({ dateStr: d.dateStr, focusField: 'overtime' })}
                  className={`flex shrink-0 items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-left transition-colors md:w-40 ${
                    otHours > 0
                      ? 'border-amber-400/50 bg-amber-950/40 text-amber-200'
                      : 'border-indigo-400/25 bg-slate-900/80 text-slate-400 hover:border-cyan-400/60 hover:text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-xs">
                    <Clock className="h-3.5 w-3.5 text-amber-400" />
                    <span>OT</span>
                  </span>
                  <span className="font-mono-tabular text-sm font-bold">
                    {otHours > 0 ? `${otHours.toFixed(2)}h` : '0.00h'}
                  </span>
                </button>

                {/* Box 4: Notes Box (Click opens keyboard directly on Notes) */}
                <button
                  type="button"
                  onClick={() => setModalTarget({ dateStr: d.dateStr, focusField: 'notes' })}
                  className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-indigo-400/20 bg-slate-900/75 px-3.5 py-2 text-left text-xs text-slate-300 hover:border-fuchsia-400/55"
                >
                  <span className="truncate">
                    {noteText ? noteText : 'Tap to write note / overtime...'}
                  </span>
                  <Keyboard className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                </button>

                {/* Box 5: Clear Entry (only when marked) */}
                {d.entry && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleClearDay(d.dateStr)}
                    aria-label={`Clear ${d.dateStr}`}
                    className="no-print btn-3d-silver flex shrink-0 items-center justify-center rounded-lg p-2.5 text-slate-300 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {modalTarget && (
        <DayKeyboardModal
          dateStr={modalTarget.dateStr}
          initialEntry={entryMap.get(modalTarget.dateStr) || null}
          initialFocusField={modalTarget.focusField}
          onClose={() => setModalTarget(null)}
          onSave={upsertDay}
        />
      )}
    </div>
  );
}
