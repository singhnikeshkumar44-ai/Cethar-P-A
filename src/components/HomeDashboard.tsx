import { useState, type FormEvent } from 'react';
import {
  CalendarCheck2,
  CalendarRange,
  Check,
  Clock,
  Music,
  User,
  UserCheck,
  UserX,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ActiveTab, PersonalDayEntry, PersonalProfile } from '../types';
import { api } from '../utils/api';
import { CountingBoxes3D } from './CountingBoxes3D';

interface HomeDashboardProps {
  profile: PersonalProfile;
  entries: PersonalDayEntry[];
  soundEnabled: boolean;
  volume: number;
  onProfileChange: (next: PersonalProfile) => void;
  onToggleSound: () => void;
  onChangeVolume: (val: number) => void;
  onNavigate: (tab: ActiveTab) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function HomeDashboard({
  profile,
  entries,
  soundEnabled,
  volume,
  onProfileChange,
  onToggleSound,
  onChangeVolume,
  onNavigate,
  onNotify,
}: HomeDashboardProps) {
  const [nameInput, setNameInput] = useState(profile.name);
  const [roleInput, setRoleInput] = useState(profile.role);
  const [mobileInput, setMobileInput] = useState(profile.mobile);
  const [savingProfile, setSavingProfile] = useState(false);

  const yearPrefix = String(profile.selectedYear);
  const yearEntries = entries.filter((e) => e.date.startsWith(yearPrefix));
  const presentDays = yearEntries.filter((e) => e.status === 'PRESENT').length;
  const absentDays = yearEntries.filter((e) => e.status === 'ABSENT').length;
  const totalOvertime = yearEntries.reduce((sum, e) => sum + e.overtimeHours, 0);
  const totalMarked = presentDays + absentDays;
  const attendanceRate = totalMarked > 0 ? Math.round((presentDays / totalMarked) * 100) : 0;

  const activeMonthsCount = new Set(yearEntries.map((e) => e.date.slice(0, 7))).size;

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      onNotify('Please type your name first.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api.saveProfile({
        name: nameInput.trim(),
        role: roleInput.trim() || 'Personal Attendance & Overtime',
        mobile: mobileInput.trim(),
        selectedYear: profile.selectedYear,
      });
      onProfileChange(res.profile);
      onNotify(`Saved personal profile for ${res.profile.name}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const kpiCards = [
    {
      title: 'Personal Name',
      value: profile.name || 'Not Set Yet',
      subtitle: `${profile.role || 'Personal Tracker'} · ${profile.selectedYear}`,
      icon: User,
      cardBg: 'from-cyan-600/25 via-blue-900/40 to-slate-950/90 border-cyan-400/35',
      valueColor: 'text-cyan-300',
      action: () => onNavigate('months'),
    },
    {
      title: `Present Days (${profile.selectedYear})`,
      value: String(presentDays),
      subtitle: 'Days marked Present',
      icon: UserCheck,
      cardBg: 'from-emerald-600/25 via-teal-900/35 to-slate-950/90 border-emerald-400/35',
      valueColor: 'text-emerald-300',
      action: () => onNavigate('months'),
    },
    {
      title: `Absent Days (${profile.selectedYear})`,
      value: String(absentDays),
      subtitle: 'Days marked Absent',
      icon: UserX,
      cardBg: 'from-rose-600/25 via-pink-900/35 to-slate-950/90 border-rose-400/35',
      valueColor: 'text-rose-300',
      action: () => onNavigate('months'),
    },
    {
      title: `Overtime Hours (${profile.selectedYear})`,
      value: `${totalOvertime.toFixed(2)} hrs`,
      subtitle: 'Total overtime logged',
      icon: Clock,
      cardBg: 'from-amber-500/25 via-orange-900/35 to-slate-950/90 border-amber-400/35',
      valueColor: 'text-amber-300',
      action: () => onNavigate('months'),
    },
    {
      title: 'Attendance Rate',
      value: `${attendanceRate}%`,
      subtitle: `${presentDays} present out of ${totalMarked} marked`,
      icon: CalendarCheck2,
      cardBg: 'from-violet-600/25 via-purple-900/35 to-slate-950/90 border-violet-400/35',
      valueColor: 'text-violet-300',
      action: () => onNavigate('months'),
    },
    {
      title: `${profile.selectedYear} Months Active`,
      value: `${activeMonthsCount} / 12`,
      subtitle: 'January to December sheet',
      icon: CalendarRange,
      cardBg: 'from-fuchsia-600/25 via-indigo-900/35 to-slate-950/90 border-fuchsia-400/35',
      valueColor: 'text-fuchsia-300',
      action: () => onNavigate('months'),
    },
  ];

  return (
    <div className="space-y-8">
      {/* Personal Profile Setup + Piano Music Header */}
      <section className="glass-3d-panel rounded-2xl p-6 sm:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex-1">
            <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {profile.name ? (
                <>
                  {profile.name}&apos;s{' '}
                  <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 bg-clip-text text-transparent">
                    {profile.selectedYear} Tracker
                  </span>
                </>
              ) : (
                <>
                  Personal{' '}
                  <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 bg-clip-text text-transparent">
                    {profile.selectedYear} Attendance &amp; Overtime
                  </span>
                </>
              )}
            </h1>
            <p className="mt-1.5 text-sm text-slate-300">
              Single-person personal workspace · Fill your own name, daily Present/Absent, and Overtime hours
            </p>
          </div>

          {/* Soft Piano Ambient Audio Controls (Starts OFF; User-Initiated Only) */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-indigo-400/30 bg-slate-950/75 px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
              <Music className="h-4 w-4 text-cyan-400" />
              <span>Soft Piano</span>
            </div>

            <button
              type="button"
              onClick={onToggleSound}
              aria-pressed={soundEnabled}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                soundEnabled ? 'btn-3d-blue text-white' : 'btn-3d-silver text-slate-200'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>{soundEnabled ? 'Sound ON' : 'Sound OFF'}</span>
            </button>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span className="sr-only">Piano Volume</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
                className="h-1.5 w-24 cursor-pointer accent-cyan-400"
              />
              <span className="font-mono-tabular w-9 text-right text-slate-200">
                {Math.round(volume * 100)}%
              </span>
            </label>
          </div>
        </div>

        {/* Inline Personal Name Form */}
        <form
          onSubmit={handleProfileSave}
          className="mt-6 grid grid-cols-1 gap-3 border-t border-indigo-400/20 pt-5 sm:grid-cols-12"
        >
          <div className="sm:col-span-4">
            <label htmlFor="personal-name" className="mb-1 block text-xs font-medium text-slate-300">
              Your Name
            </label>
            <input
              id="personal-name"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Apna naam likhein..."
              className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/85 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="personal-role" className="mb-1 block text-xs font-medium text-slate-300">
              Department / Work Role
            </label>
            <input
              id="personal-role"
              type="text"
              value={roleInput}
              onChange={(e) => setRoleInput(e.target.value)}
              placeholder="e.g. Technician / Office"
              className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/85 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="personal-mobile" className="mb-1 block text-xs font-medium text-slate-300">
              Mobile Number (Optional)
            </label>
            <input
              id="personal-mobile"
              type="tel"
              value={mobileInput}
              onChange={(e) => setMobileInput(e.target.value)}
              placeholder="+91 98765 43210"
              className="font-mono-tabular w-full rounded-xl border border-indigo-400/30 bg-slate-950/85 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="btn-3d-blue flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap"
            >
              <Check className="h-4 w-4" />
              <span>{savingProfile ? 'Saving...' : 'Save Name'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* 6 Colourful 3D Personal Metric Cards */}
      <section aria-label="Personal 2027 Summary" className="scene-3d grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.title}
              type="button"
              onClick={card.action}
              className={`card-3d-interactive group flex flex-col justify-between rounded-2xl border bg-gradient-to-br p-6 text-left shadow-xl ${card.cardBg}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-200">{card.title}</p>
                  <p className={`font-mono-tabular mt-3 truncate text-2xl font-bold tracking-tight sm:text-3xl ${card.valueColor}`}>
                    {card.value}
                  </p>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-slate-950/70 shadow-inner">
                  <Icon className={`h-5 w-5 ${card.valueColor}`} />
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3.5 text-xs text-slate-300">
                <span className="truncate">{card.subtitle}</span>
                <span className="font-semibold text-cyan-300 group-hover:underline whitespace-nowrap">
                  Open 2027 Sheet
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* 3D Colourful Counting 1 to 100 */}
      <CountingBoxes3D />
    </div>
  );
}
