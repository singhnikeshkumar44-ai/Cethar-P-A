import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Lock, Menu, Volume2, VolumeX, X } from 'lucide-react';
import { CountingBoxes3D } from './components/CountingBoxes3D';
import { HomeDashboard } from './components/HomeDashboard';
import { LoadingScreen } from './components/LoadingScreen';
import { PersonalMonthSheet } from './components/PersonalMonthSheet';
import { SecurityBackupPanel } from './components/SecurityBackupPanel';
import type {
  ActiveTab,
  PersonalDayEntry,
  PersonalProfile,
  PersonalWorkspaceData,
} from './types';
import { api } from './utils/api';
import { pianoEngine } from './utils/pianoEngine';

export default function App() {
  const [introDone, setIntroDone] = useState(false);
  const [checkingLock, setCheckingLock] = useState(true);
  const [hasPasscode, setHasPasscode] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [unlockInput, setUnlockInput] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('months');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState<PersonalProfile>({
    name: '',
    role: 'Personal Attendance & Overtime',
    mobile: '',
    selectedYear: 2027,
    updatedAt: '',
  });
  const [entries, setEntries] = useState<PersonalDayEntry[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(false);
  const [volume, setVolume] = useState(0.45);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const notify = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const loadWorkspace = useCallback(async () => {
    setLoadingWorkspace(true);
    try {
      const data = await api.getWorkspace();
      setProfile(data.profile);
      setEntries(data.entries);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load personal data.', 'error');
    } finally {
      setLoadingWorkspace(false);
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const lockRes = await api.getLockStatus();
        if (!active) return;
        setHasPasscode(lockRes.locked);
        if (!lockRes.locked) {
          setUnlocked(true);
          await loadWorkspace();
        }
      } catch {
        if (active) {
          setUnlocked(true);
          await loadWorkspace();
        }
      } finally {
        if (active) setCheckingLock(false);
      }
    };
    void init();
    return () => {
      active = false;
      pianoEngine.stop();
    };
  }, [loadWorkspace]);

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    setUnlockError(null);
    try {
      await api.unlock(unlockInput);
      setUnlocked(true);
      setUnlockInput('');
      await loadWorkspace();
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Incorrect passcode.');
    }
  };

  const handleToggleSound = () => {
    const next = pianoEngine.toggle();
    setSoundEnabled(next);
  };

  const handleChangeVolume = (nextVol: number) => {
    setVolume(nextVol);
    pianoEngine.setVolume(nextVol);
  };

  const handleWorkspaceRestored = (data: PersonalWorkspaceData) => {
    setProfile(data.profile);
    setEntries(data.entries);
  };

  if (!introDone) {
    return <LoadingScreen onComplete={() => setIntroDone(true)} />;
  }

  if (checkingLock) {
    return (
      <div className="cethar-bg-mesh flex min-h-screen items-center justify-center text-sm text-slate-300">
        Loading 2027 workspace...
      </div>
    );
  }

  if (hasPasscode && !unlocked) {
    return (
      <div className="cethar-bg-mesh flex min-h-screen items-center justify-center px-4">
        <form
          onSubmit={handleUnlock}
          className="glass-3d-panel w-full max-w-sm rounded-2xl p-7 text-center"
        >
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/40 bg-blue-950/60">
            <Lock className="h-7 w-7 text-cyan-300" />
          </div>
          <h1 className="font-display text-xl font-bold text-white">CETHAR P+A Locked</h1>
          <p className="mt-1 text-xs text-slate-300">Enter your personal passcode to continue</p>

          <input
            type="password"
            value={unlockInput}
            onChange={(e) => setUnlockInput(e.target.value)}
            placeholder="Passcode..."
            autoFocus
            className="mt-5 w-full rounded-xl border border-indigo-400/35 bg-slate-950/90 px-4 py-2.5 text-center text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />

          {unlockError && (
            <p className="mt-2 text-xs font-medium text-rose-300">{unlockError}</p>
          )}

          <button
            type="submit"
            className="btn-3d-blue mt-4 w-full rounded-xl py-2.5 text-sm font-bold text-white"
          >
            Unlock
          </button>
        </form>
      </div>
    );
  }

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'months', label: '2027 Months & Lines' },
    { id: 'dashboard', label: 'My Profile & Summary' },
    { id: 'counting', label: '1–100 3D Boxes' },
    { id: 'backup', label: 'Backup & Lock' },
  ];

  const selectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="cethar-bg-mesh relative min-h-screen text-slate-100">
      <div className="cethar-grid-overlay pointer-events-none fixed inset-0 opacity-65" />

      {/* 3-Zone Top Navigation Bar */}
      <header className="no-print sticky top-0 z-30 border-b border-indigo-400/20 bg-slate-950/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => selectTab('months')}
            className="font-display text-lg font-extrabold tracking-wide text-white whitespace-nowrap shrink-0"
          >
            CETHAR{' '}
            <span className="bg-gradient-to-r from-cyan-300 to-fuchsia-400 bg-clip-text text-transparent">
              P+A
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav aria-label="Primary Navigation" className="hidden items-center gap-6 lg:flex">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'border-cyan-400 text-white'
                    : 'border-transparent text-slate-400 hover:border-indigo-400/50 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Menu */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-pressed={soundEnabled}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                soundEnabled ? 'btn-3d-blue text-white' : 'btn-3d-silver text-slate-200'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-cyan-200" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-slate-300" />
              )}
              <span>{soundEnabled ? 'Piano ON' : 'Piano OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle Menu"
              className="btn-3d-silver flex h-10 w-10 items-center justify-center rounded-xl text-slate-200 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-indigo-400/20 bg-slate-950/95 px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`rounded-xl px-3 py-2.5 text-left text-xs font-semibold whitespace-nowrap ${
                    activeTab === item.id
                      ? 'btn-3d-blue text-white'
                      : 'btn-3d-silver text-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:py-9">
        {loadingWorkspace ? (
          <div className="glass-3d-panel rounded-2xl p-10 text-center text-sm text-slate-300">
            Loading your 2027 attendance sheet...
          </div>
        ) : (
          <>
            {activeTab === 'months' && (
              <PersonalMonthSheet
                profile={profile}
                entries={entries}
                onProfileChange={setProfile}
                onEntriesChange={setEntries}
                onNotify={notify}
              />
            )}
            {activeTab === 'dashboard' && (
              <HomeDashboard
                profile={profile}
                entries={entries}
                soundEnabled={soundEnabled}
                volume={volume}
                onProfileChange={setProfile}
                onToggleSound={handleToggleSound}
                onChangeVolume={handleChangeVolume}
                onNavigate={selectTab}
                onNotify={notify}
              />
            )}
            {activeTab === 'counting' && <CountingBoxes3D />}
            {activeTab === 'backup' && (
              <SecurityBackupPanel
                isLocked={hasPasscode}
                onLockStatusChange={setHasPasscode}
                onWorkspaceRestored={handleWorkspaceRestored}
                onNotify={notify}
              />
            )}
          </>
        )}
      </main>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed right-4 bottom-4 z-50 rounded-xl border px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-xl ${
            toast.type === 'error'
              ? 'border-rose-500/55 bg-rose-950/90 text-rose-100'
              : 'border-cyan-400/55 bg-slate-900/95 text-cyan-100'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
