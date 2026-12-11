import { beforeEach, describe, expect, it } from 'vitest';
import { emptyState, type AppState } from '../domain/types';
import { exportBackup, parseBackup } from './backup';
import { LocalStorageAdapter, migrate, serialize, STORAGE_KEY } from './storage';

const sample: AppState = {
  topics: [{ id: 't1', name: 'LeetCode', color: 'moss', createdAt: 1 }],
  days: {
    '2026-12-11': {
      date: '2026-12-11',
      goals: [{ id: 'g1', topicId: 't1', done: true, entryId: 'e1' }],
    },
  },
  entries: [{ id: 'e1', topicId: 't1', date: '2026-12-11', message: 'Two Sum', createdAt: 2 }],
};

describe('LocalStorageAdapter', () => {
  beforeEach(() => localStorage.clear());

  it('starts empty and round-trips state', () => {
    const adapter = new LocalStorageAdapter(localStorage);
    expect(adapter.load()).toEqual(emptyState());
    adapter.save(sample);
    expect(new LocalStorageAdapter(localStorage).load()).toEqual(sample);
  });

  it('keeps a copy of unreadable data instead of overwriting it', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    const original = console.error;
    console.error = () => {};
    expect(new LocalStorageAdapter(localStorage).load()).toEqual(emptyState());
    console.error = original;
    const kept = Object.keys(localStorage).find((k) => k.startsWith(`${STORAGE_KEY}:unreadable:`));
    expect(kept && localStorage.getItem(kept)).toBe('{not json');
  });
});

describe('migrate', () => {
  it('reads the current envelope', () => {
    expect(migrate(JSON.parse(serialize(sample)))).toEqual(sample);
  });

  it('refuses data from a newer version', () => {
    expect(() => migrate({ version: 99, data: sample })).toThrow(/newer version/);
  });

  it('drops goals and entries that point at missing topics', () => {
    const broken = {
      ...sample,
      entries: [
        ...sample.entries,
        { id: 'e2', topicId: 'gone', date: '2026-12-11', message: 'x', createdAt: 1 },
      ],
    };
    expect(migrate({ version: 1, data: broken }).entries).toHaveLength(1);
  });
});

describe('backups', () => {
  it('round-trips through export and import', () => {
    expect(parseBackup(exportBackup(sample))).toEqual(sample);
  });

  it('rejects files that are not Daily Focus backups', () => {
    expect(() => parseBackup('nope')).toThrow(/not valid JSON/);
    expect(() => parseBackup(JSON.stringify({ app: 'other', data: {} }))).toThrow(/different app/);
    expect(() => parseBackup(JSON.stringify({ version: 1, data: { topics: 'x' } }))).toThrow(
      /missing topics/,
    );
  });
});
