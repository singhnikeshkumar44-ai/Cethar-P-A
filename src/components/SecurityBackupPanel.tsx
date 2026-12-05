import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Database, Download, Lock, ShieldCheck, Unlock, Upload } from 'lucide-react';
import type { PersonalBackupPayload, PersonalWorkspaceData } from '../types';
import { api } from '../utils/api';

interface SecurityBackupPanelProps {
  isLocked: boolean;
  onLockStatusChange: (locked: boolean) => void;
  onWorkspaceRestored: (data: PersonalWorkspaceData) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function SecurityBackupPanel({
  isLocked,
  onLockStatusChange,
  onWorkspaceRestored,
  onNotify,
}: SecurityBackupPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<PersonalBackupPayload | null>(null);
  const [restoring, setRestoring] = useState(false);

  const [passcodeInput, setPasscodeInput] = useState('');
  const [savingLock, setSavingLock] = useState(false);

  const handleDownloadBackup = async () => {
    try {
      const payload = await api.downloadBackup();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cethar-pa-personal-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('Personal backup file downloaded.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Backup download failed.', 'error');
    }
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PersonalBackupPayload;
      if (!parsed || !parsed.profile || !Array.isArray(parsed.entries)) {
        onNotify('Selected file is not a valid personal backup.', 'error');
        return;
      }
      setPendingBackup(parsed);
    } catch {
      onNotify('Could not read JSON backup file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const confirmRestore = async () => {
    if (!pendingBackup) return;
    setRestoring(true);
    try {
      const restored = await api.restoreBackup(pendingBackup);
      onWorkspaceRestored(restored);
      setPendingBackup(null);
      onNotify('Personal 2027 data restored successfully.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Restore failed.', 'error');
    } finally {
      setRestoring(false);
    }
  };

  const handleSavePasscode = async (e: FormEvent) => {
    e.preventDefault();
    if (passcodeInput.trim().length < 4) {
      onNotify('Enter at least 4 characters for your personal passcode.', 'error');
      return;
    }
    setSavingLock(true);
    try {
      const res = await api.setPasscode(passcodeInput.trim());
      onLockStatusChange(res.locked);
      setPasscodeInput('');
      onNotify('Personal passcode lock enabled.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to set passcode.', 'error');
    } finally {
      setSavingLock(false);
    }
  };

  const handleRemovePasscode = async () => {
    setSavingLock(true);
    try {
      const res = await api.setPasscode('');
      onLockStatusChange(res.locked);
      onNotify('Personal passcode lock removed.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to remove passcode.', 'error');
    } finally {
      setSavingLock(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Backup & Restore */}
      <section className="glass-3d-panel rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <Database className="h-5 w-5 text-cyan-400" />
          <h2 className="font-display text-lg font-bold text-white">
            Personal Data Backup &amp; Restore
          </h2>
        </div>
        <p className="text-sm text-slate-300">
          Your personal name, Present/Absent marks, and Overtime hours stay saved on the server even after closing the app. Download a backup file anytime.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="btn-3d-blue flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Download className="h-4 w-4" />
            <span>Download Backup (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-3d-silver flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-200"
          >
            <Upload className="h-4 w-4" />
            <span>Restore Backup File</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileSelected}
            className="hidden"
          />
        </div>

        {pendingBackup && (
          <div className="mt-5 rounded-xl border border-cyan-400/45 bg-blue-950/45 p-4">
            <p className="text-sm font-semibold text-white">Confirm Restore</p>
            <p className="mt-1 text-xs text-slate-300">
              Profile: {pendingBackup.profile.name || 'Personal'} ·{' '}
              <span className="font-mono-tabular text-cyan-300">
                {pendingBackup.entries.length} day entries
              </span>
            </p>
            <div className="mt-3 flex gap-2.5">
              <button
                type="button"
                disabled={restoring}
                onClick={confirmRestore}
                className="btn-3d-blue rounded-lg px-3.5 py-2 text-xs font-semibold text-white"
              >
                {restoring ? 'Restoring...' : 'Restore Now'}
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="btn-3d-silver rounded-lg px-3.5 py-2 text-xs text-slate-200"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Optional Personal Passcode Lock */}
      <section className="glass-3d-panel rounded-2xl p-6">
        <div className="mb-3 flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-fuchsia-400" />
          <h2 className="font-display text-lg font-bold text-white">
            Optional Personal App Lock
          </h2>
        </div>
        <p className="text-sm text-slate-300">
          Status:{' '}
          <span className={isLocked ? 'font-semibold text-emerald-300' : 'text-slate-400'}>
            {isLocked ? 'Passcode Lock Enabled' : 'Unlocked (Direct Access)'}
          </span>
        </p>

        <form onSubmit={handleSavePasscode} className="mt-5 space-y-3">
          <label htmlFor="personal-passcode" className="block text-xs font-medium text-slate-300">
            {isLocked ? 'Set New Passcode' : 'Enable Passcode (4+ characters)'}
          </label>
          <input
            id="personal-passcode"
            type="password"
            value={passcodeInput}
            onChange={(e) => setPasscodeInput(e.target.value)}
            placeholder="Enter personal passcode..."
            className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/85 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />
          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={savingLock}
              className="btn-3d-blue flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{isLocked ? 'Update Passcode' : 'Enable Lock'}</span>
            </button>

            {isLocked && (
              <button
                type="button"
                disabled={savingLock}
                onClick={handleRemovePasscode}
                className="btn-3d-silver flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-rose-300"
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>Remove Lock</span>
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
