import type {
  PersonalBackupPayload,
  PersonalDayEntry,
  PersonalProfile,
  PersonalWorkspaceData,
} from '../types';

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  getLockStatus() {
    return apiRequest<{ locked: boolean }>('/api/personal/lock-status');
  },

  unlock(passcode: string) {
    return apiRequest<{ unlocked: boolean }>('/api/personal/unlock', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
  },

  setPasscode(passcode: string) {
    return apiRequest<{ locked: boolean }>('/api/personal/set-passcode', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
  },

  getWorkspace() {
    return apiRequest<PersonalWorkspaceData>('/api/personal/workspace');
  },

  saveProfile(payload: {
    name: string;
    role: string;
    mobile: string;
    selectedYear: number;
  }) {
    return apiRequest<{ profile: PersonalProfile }>('/api/personal/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  saveEntry(payload: {
    date: string;
    status: 'PRESENT' | 'ABSENT' | 'UNMARKED';
    overtimeHours: number;
    notes: string;
  }) {
    return apiRequest<{ entry: PersonalDayEntry | null; date: string }>('/api/personal/entry', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteEntry(date: string) {
    return apiRequest<{ ok: boolean }>(`/api/personal/entry/${encodeURIComponent(date)}`, {
      method: 'DELETE',
    });
  },

  downloadBackup() {
    return apiRequest<PersonalBackupPayload>('/api/personal/backup');
  },

  restoreBackup(payload: PersonalBackupPayload) {
    return apiRequest<PersonalWorkspaceData>('/api/personal/restore', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
