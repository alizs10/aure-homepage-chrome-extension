import type { Favorite, Folder, Routine } from '@/features/bookmarks';
import type {
    CalendarNote,
    Counter,
    MoodHistory,
    NoteAndChecklist,
    Pet,
    PomodoroHistoryEntry,
    PomodoroTask,
    PomodoroActiveState,
    Progress,
    ProgressLabel,
} from '@/types/entities';
import type { Wallpaper } from '@/types';
import Dexie, { type Table } from 'dexie';
import type { SyncRecordMeta } from '@/lib/sync/types';
import { registerSyncHooks } from '@/lib/sync/tracker';

export class NewTabDB extends Dexie {
    wallpapers!: Table<Wallpaper, string>;
    moods!: Table<MoodHistory, number>;
    pets!: Table<Pet, number>;
    calendar!: Table<CalendarNote, number>;
    notes!: Table<NoteAndChecklist, number>;
    favorites!: Table<Favorite, number>;
    folders!: Table<Folder, number>;
    routines!: Table<Routine, number>;
    pomodoroHistory!: Table<PomodoroHistoryEntry, number>;
    pomodoroTasks!: Table<PomodoroTask, number>;
    pomodoroActiveState!: Table<PomodoroActiveState, string>;
    counters!: Table<Counter, number>;
    progresses!: Table<Progress, number>;
    progressLabels!: Table<ProgressLabel, number>;
    cachedFavicons!: Table<CachedFavicon, string>;
    syncRecords!: Table<SyncRecordMeta, [string, string]>;

    constructor() {
        super('newtab-db');

        this.version(14).stores({
            wallpapers: 'id',
            moods: 'id',
            pets: 'id',
            calendar: 'id, date',
            notes: 'id',
            favorites: 'id',
            folders: 'id',
            pomodoroHistory: '++id, type, completedAt, taskId',
            pomodoroTasks: '++id, name, createdAt',
            pomodoroActiveState: 'id',
            counters: '++id, type, createdAt',
            progresses: '++id, completed, deadline',
            progressLabels: '++id, name',
        });

        this.version(15).stores({
            cachedFavicons: 'domain, updatedAt',
        });

        this.version(16).stores({
            routines: 'id',
        });

        this.version(17).stores({
            syncRecords: '[table+localKey], syncId, table, updatedAt, deletedAt',
        });

        registerSyncHooks(this);
    }
}

export interface CachedFavicon {
    domain: string;
    dataUrl: string;
    updatedAt: number;
}

export const db = new NewTabDB();