export type DayStatus = 'PRESENT' | 'ABSENT' | 'UNMARKED';

export interface PersonalProfile {
  name: string;
  role: string;
  mobile: string;
  selectedYear: number;
  updatedAt: string;
}

export interface PersonalDayEntry {
  date: string; // YYYY-MM-DD
  status: DayStatus;
  overtimeHours: number;
  notes: string;
  updatedAt: string;
}

export interface PersonalWorkspaceData {
  profile: PersonalProfile;
  entries: PersonalDayEntry[];
}

export interface PersonalBackupPayload extends PersonalWorkspaceData {
  version: string;
  app: string;
  exportedAt: string;
}

export type ActiveTab = 'months' | 'dashboard' | 'counting' | 'backup';
