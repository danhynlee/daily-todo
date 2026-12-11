import type { AppState } from '../domain/types';
import { InvalidDataError } from '../domain/validate';
import { migrate, SCHEMA_VERSION } from './storage';

const APP = 'daily-focus';

export function exportBackup(state: AppState, now: Date = new Date()): string {
  return JSON.stringify(
    { app: APP, version: SCHEMA_VERSION, exportedAt: now.toISOString(), data: state },
    null,
    2,
  );
}

/** Parses a backup file. Throws an Error with a readable message if it can't be used. */
export function parseBackup(text: string): AppState {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new InvalidDataError('the file is not valid JSON');
  }
  if (typeof raw === 'object' && raw !== null && 'app' in raw && raw.app !== APP) {
    throw new InvalidDataError('the file was exported by a different app');
  }
  return migrate(raw);
}

export function downloadBackup(state: AppState, today: string): void {
  const blob = new Blob([exportBackup(state)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `daily-focus-${today}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
