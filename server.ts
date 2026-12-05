import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type {
  DayStatus,
  PersonalBackupPayload,
  PersonalDayEntry,
  PersonalProfile,
} from './src/types.ts';

dotenv.config();

interface PersonalDatabaseSchema {
  version: string;
  profile: PersonalProfile;
  entries: PersonalDayEntry[];
  passcodeHash: string | null;
  passcodeSalt: string | null;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'cethar-personal-db.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function createInitialDatabase(): PersonalDatabaseSchema {
  const nowIso = new Date().toISOString();
  return {
    version: '2.0.0',
    profile: {
      name: '',
      role: 'Personal Attendance & Overtime',
      mobile: '',
      selectedYear: 2027,
      updatedAt: nowIso,
    },
    entries: [],
    passcodeHash: null,
    passcodeSalt: null,
  };
}

let writeQueue = Promise.resolve();

function saveDatabaseSync(db: PersonalDatabaseSchema): void {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

function loadDatabase(): PersonalDatabaseSchema {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDatabase();
    saveDatabaseSync(initial);
    return initial;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  return JSON.parse(raw) as PersonalDatabaseSchema;
}

let dbCache: PersonalDatabaseSchema = loadDatabase();

function mutateDatabase<T>(fn: (db: PersonalDatabaseSchema) => T): Promise<T> {
  const next = writeQueue.then(() => {
    const result = fn(dbCache);
    saveDatabaseSync(dbCache);
    return result;
  });
  writeQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function isValidDateYMD(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function hashPasscode(passcode: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, actualSalt, 64).toString('hex');
  return { hash, salt: actualSalt };
}

function verifyPasscode(passcode: string, storedHash: string, salt: string): boolean {
  const derived = crypto.scryptSync(passcode, salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'CETHAR P+A Personal 2027' });
  });

  app.get('/api/personal/lock-status', (_req, res) => {
    res.json({ locked: Boolean(dbCache.passcodeHash) });
  });

  app.post('/api/personal/unlock', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!dbCache.passcodeHash || !dbCache.passcodeSalt) {
      res.json({ unlocked: true });
      return;
    }
    if (!verifyPasscode(passcode, dbCache.passcodeHash, dbCache.passcodeSalt)) {
      res.status(401).json({ error: 'Incorrect passcode.' });
      return;
    }
    res.json({ unlocked: true });
  });

  app.post('/api/personal/set-passcode', async (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode === '') {
      await mutateDatabase((db) => {
        db.passcodeHash = null;
        db.passcodeSalt = null;
      });
      res.json({ locked: false });
      return;
    }
    if (passcode.length < 4) {
      res.status(400).json({ error: 'Passcode must be at least 4 characters.' });
      return;
    }
    const { hash, salt } = hashPasscode(passcode);
    await mutateDatabase((db) => {
      db.passcodeHash = hash;
      db.passcodeSalt = salt;
    });
    res.json({ locked: true });
  });

  app.get('/api/personal/workspace', (_req, res) => {
    res.json({
      profile: dbCache.profile,
      entries: dbCache.entries,
    });
  });

  app.put('/api/personal/profile', async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
    const role = typeof req.body?.role === 'string' ? req.body.role.trim().slice(0, 80) : '';
    const mobile = typeof req.body?.mobile === 'string' ? req.body.mobile.trim().slice(0, 30) : '';
    const rawYear = Number(req.body?.selectedYear);
    const selectedYear =
      Number.isInteger(rawYear) && rawYear >= 2000 && rawYear <= 2099 ? rawYear : 2027;

    const updated = await mutateDatabase((db) => {
      db.profile = {
        name,
        role: role || 'Personal Attendance & Overtime',
        mobile,
        selectedYear,
        updatedAt: new Date().toISOString(),
      };
      return db.profile;
    });

    res.json({ profile: updated });
  });

  app.put('/api/personal/entry', async (req, res) => {
    const date = req.body?.date;
    const rawStatus = req.body?.status;
    const status: DayStatus =
      rawStatus === 'PRESENT' || rawStatus === 'ABSENT' ? rawStatus : 'UNMARKED';
    const rawOt = Number(req.body?.overtimeHours);
    const overtimeHours =
      Number.isFinite(rawOt) && rawOt >= 0 && rawOt <= 24 ? Math.round(rawOt * 100) / 100 : 0;
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 300) : '';

    if (!isValidDateYMD(date)) {
      res.status(400).json({ error: 'Valid date (YYYY-MM-DD) is required.' });
      return;
    }

    const entry = await mutateDatabase((db) => {
      if (status === 'UNMARKED' && overtimeHours === 0 && !notes) {
        db.entries = db.entries.filter((e) => e.date !== date);
        return null;
      }

      const nextEntry: PersonalDayEntry = {
        date,
        status,
        overtimeHours,
        notes,
        updatedAt: new Date().toISOString(),
      };

      const idx = db.entries.findIndex((e) => e.date === date);
      if (idx >= 0) {
        db.entries[idx] = nextEntry;
      } else {
        db.entries.push(nextEntry);
      }
      return nextEntry;
    });

    res.json({ entry, date });
  });

  app.delete('/api/personal/entry/:date', async (req, res) => {
    const date = String(req.params.date || '');
    await mutateDatabase((db) => {
      db.entries = db.entries.filter((e) => e.date !== date);
    });
    res.json({ ok: true });
  });

  app.get('/api/personal/backup', (_req, res) => {
    const payload: PersonalBackupPayload = {
      version: dbCache.version,
      app: 'CETHAR P+A Personal 2027',
      exportedAt: new Date().toISOString(),
      profile: dbCache.profile,
      entries: dbCache.entries,
    };
    res.json(payload);
  });

  app.post('/api/personal/restore', async (req, res) => {
    const payload = req.body;
    if (!payload || !payload.profile || !Array.isArray(payload.entries)) {
      res.status(400).json({ error: 'Invalid personal backup file.' });
      return;
    }

    const safeProfile: PersonalProfile = {
      name: String(payload.profile.name || '').slice(0, 80),
      role: String(payload.profile.role || 'Personal Attendance & Overtime').slice(0, 80),
      mobile: String(payload.profile.mobile || '').slice(0, 30),
      selectedYear:
        Number.isInteger(Number(payload.profile.selectedYear)) &&
        Number(payload.profile.selectedYear) >= 2000 &&
        Number(payload.profile.selectedYear) <= 2099
          ? Number(payload.profile.selectedYear)
          : 2027,
      updatedAt: new Date().toISOString(),
    };

    const safeEntries: PersonalDayEntry[] = payload.entries
      .filter((e: unknown): e is PersonalDayEntry => Boolean(e) && isValidDateYMD((e as PersonalDayEntry).date))
      .map((e: PersonalDayEntry) => ({
        date: e.date,
        status: e.status === 'PRESENT' || e.status === 'ABSENT' ? e.status : 'UNMARKED',
        overtimeHours:
          Number.isFinite(Number(e.overtimeHours)) && Number(e.overtimeHours) >= 0
            ? Math.min(24, Math.round(Number(e.overtimeHours) * 100) / 100)
            : 0,
        notes: String(e.notes || '').slice(0, 300),
        updatedAt: new Date().toISOString(),
      }));

    await mutateDatabase((db) => {
      db.profile = safeProfile;
      db.entries = safeEntries;
    });

    res.json({ profile: safeProfile, entries: safeEntries });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CETHAR P+A Personal 2027 server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
