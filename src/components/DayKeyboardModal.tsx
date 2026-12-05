import { useEffect, useState, type FormEvent } from 'react';
import { Check, CheckCircle2, Delete, Keyboard, X, XCircle } from 'lucide-react';
import type { DayStatus, PersonalDayEntry } from '../types';

interface DayKeyboardModalProps {
  dateStr: string;
  initialEntry: PersonalDayEntry | null;
  initialFocusField: 'overtime' | 'notes';
  onClose: () => void;
  onSave: (payload: {
    date: string;
    status: DayStatus;
    overtimeHours: number;
    notes: string;
  }) => Promise<void>;
}

const NUM_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'];
const QUICK_OT_PRESETS = ['0', '1', '1.5', '2', '3', '4', '6', '8'];
const QWERTY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

export function DayKeyboardModal({
  dateStr,
  initialEntry,
  initialFocusField,
  onClose,
  onSave,
}: DayKeyboardModalProps) {
  const [status, setStatus] = useState<DayStatus>(initialEntry?.status || 'PRESENT');
  const [overtimeText, setOvertimeText] = useState<string>(
    initialEntry && initialEntry.overtimeHours > 0 ? String(initialEntry.overtimeHours) : '',
  );
  const [notes, setNotes] = useState<string>(initialEntry?.notes || '');
  const [activeField, setActiveField] = useState<'overtime' | 'notes'>(initialFocusField);
  const [saving, setSaving] = useState(false);

  const formattedHeading = new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const appendOvertimeChar = (ch: string) => {
    setOvertimeText((prev) => {
      if (ch === '.') {
        if (prev.includes('.')) return prev;
        return prev === '' ? '0.' : `${prev}.`;
      }
      const next = prev === '0' ? ch : `${prev}${ch}`;
      const num = Number(next);
      if (!Number.isFinite(num) || num > 24) return prev;
      return next;
    });
  };

  const backspaceOvertime = () => {
    setOvertimeText((prev) => prev.slice(0, -1));
  };

  const appendNoteChar = (ch: string) => {
    setNotes((prev) => (prev.length >= 250 ? prev : `${prev}${ch}`));
  };

  const backspaceNote = () => {
    setNotes((prev) => prev.slice(0, -1));
  };

  const handleSubmit = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const parsedOt = Number(overtimeText);
    const safeOt =
      overtimeText.trim() !== '' && Number.isFinite(parsedOt) && parsedOt >= 0
        ? Math.min(24, Math.round(parsedOt * 100) / 100)
        : 0;

    setSaving(true);
    try {
      await onSave({
        date: dateStr,
        status,
        overtimeHours: safeOt,
        notes: notes.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Edit attendance and overtime for ${formattedHeading}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="glass-3d-panel max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-cyan-400/35 p-5 sm:p-6">
        {/* Header */}
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-indigo-400/20 pb-3.5">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
              <Keyboard className="h-4 w-4" />
              <span>Day Entry &amp; On-Screen 3D Keyboard</span>
            </div>
            <h3 className="font-display mt-1 text-xl font-bold text-white">
              {formattedHeading}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard"
            className="btn-3d-silver rounded-xl p-2 text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Status Selector: PRESENT / ABSENT / UNMARKED */}
          <div>
            <p className="mb-2 text-xs font-medium text-slate-300">Attendance Status</p>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setStatus('PRESENT')}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-white ${
                  status === 'PRESENT'
                    ? 'btn-3d-present ring-2 ring-emerald-200'
                    : 'btn-3d-silver opacity-80'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>PRESENT</span>
              </button>

              <button
                type="button"
                onClick={() => setStatus('ABSENT')}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-white ${
                  status === 'ABSENT'
                    ? 'btn-3d-absent ring-2 ring-rose-200'
                    : 'btn-3d-silver opacity-80'
                }`}
              >
                <XCircle className="h-4 w-4" />
                <span>ABSENT</span>
              </button>

              <button
                type="button"
                onClick={() => setStatus('UNMARKED')}
                className={`rounded-xl py-2.5 text-xs font-semibold text-slate-200 ${
                  status === 'UNMARKED'
                    ? 'btn-3d-blue ring-2 ring-cyan-200'
                    : 'btn-3d-silver opacity-80'
                }`}
              >
                Clear Status
              </button>
            </div>
          </div>

          {/* Inputs: Overtime Hours + Notes */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="modal-ot-input" className="mb-1 block text-xs font-medium text-slate-300">
                Overtime Hours (Tap or Type)
              </label>
              <input
                id="modal-ot-input"
                type="text"
                inputMode="decimal"
                value={overtimeText}
                onFocus={() => setActiveField('overtime')}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^0-9.]/g, '');
                  if ((val.match(/\./g) || []).length <= 1) {
                    setOvertimeText(val);
                  }
                }}
                placeholder="0.0"
                className={`font-mono-tabular w-full rounded-xl border bg-slate-950/90 px-3.5 py-2.5 text-lg font-bold text-amber-300 placeholder-slate-500 focus:outline-none ${
                  activeField === 'overtime'
                    ? 'border-cyan-400 ring-2 ring-cyan-400/30'
                    : 'border-indigo-400/30'
                }`}
              />
            </div>

            <div>
              <label htmlFor="modal-notes-input" className="mb-1 block text-xs font-medium text-slate-300">
                Work / Overtime Notes
              </label>
              <input
                id="modal-notes-input"
                type="text"
                value={notes}
                onFocus={() => setActiveField('notes')}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note..."
                className={`w-full rounded-xl border bg-slate-950/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none ${
                  activeField === 'notes'
                    ? 'border-fuchsia-400 ring-2 ring-fuchsia-400/30'
                    : 'border-indigo-400/30'
                }`}
              />
            </div>
          </div>

          {/* Interactive 3D On-Screen Keyboard */}
          <div className="rounded-2xl border border-indigo-400/30 bg-slate-950/85 p-3.5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveField('overtime')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    activeField === 'overtime' ? 'btn-3d-blue text-white' : 'btn-3d-silver text-slate-300'
                  }`}
                >
                  Overtime Keypad (0–9)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveField('notes')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    activeField === 'notes' ? 'btn-3d-blue text-white' : 'btn-3d-silver text-slate-300'
                  }`}
                >
                  Notes Keyboard (A–Z)
                </button>
              </div>
              <span className="hidden text-[11px] text-slate-400 sm:inline">
                Physical keyboard also supported
              </span>
            </div>

            {activeField === 'overtime' ? (
              <div className="space-y-3">
                {/* Quick Hours Presets */}
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_OT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setOvertimeText(preset === '0' ? '' : preset)}
                      className="keycap-3d font-mono-tabular rounded-lg px-3 py-1.5 text-xs font-bold text-cyan-300"
                    >
                      {preset}h
                    </button>
                  ))}
                </div>

                {/* 3D Numeric Keypad */}
                <div className="grid grid-cols-4 gap-2">
                  {NUM_KEYS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => appendOvertimeChar(key)}
                      className="keycap-3d font-mono-tabular flex h-12 items-center justify-center rounded-xl text-base font-bold text-white"
                    >
                      {key}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={backspaceOvertime}
                    aria-label="Backspace overtime"
                    className="keycap-3d flex h-12 items-center justify-center rounded-xl text-rose-300"
                  >
                    <Delete className="h-5 w-5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {QWERTY_ROWS.map((row, rowIdx) => (
                  <div key={rowIdx} className="flex justify-center gap-1 sm:gap-1.5">
                    {row.map((letter) => (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => appendNoteChar(letter.toLowerCase())}
                        className="keycap-3d flex h-10 min-w-[28px] flex-1 items-center justify-center rounded-lg text-xs font-bold text-white sm:text-sm"
                      >
                        {letter}
                      </button>
                    ))}
                  </div>
                ))}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => appendNoteChar(' ')}
                    className="keycap-3d flex h-10 flex-[3] items-center justify-center rounded-lg text-xs font-semibold text-slate-200"
                  >
                    SPACE
                  </button>
                  <button
                    type="button"
                    onClick={backspaceNote}
                    className="keycap-3d flex h-10 flex-1 items-center justify-center gap-1 rounded-lg text-xs font-semibold text-rose-300"
                  >
                    <Delete className="h-4 w-4" />
                    <span>DEL</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotes('')}
                    className="keycap-3d flex h-10 flex-1 items-center justify-center rounded-lg text-xs font-semibold text-amber-300"
                  >
                    CLEAR
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Save & Cancel */}
          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="btn-3d-silver rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-3d-blue flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-white disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              <span>{saving ? 'Saving...' : 'Save Entry'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
