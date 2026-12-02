/// <reference types="vite/client" />
import { createClient } from '@aws-amplifygen3/backend-client-js';

export const backend = createClient(
  import.meta.env.AMPLIFY_BACKEND_URL,
  import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
);

type Row = { id: string };

export type EventYear = Row & { year: number; title: string; startDate: string; endDate: string; location?: string | null };
export type Member = Row & { fullName: string; email?: string | null; phone?: string | null; dateOfBirth?: string | null; household?: string | null; active: boolean };
export type LedgerEntry = Row & { eventYear: number; kind: 'expense' | 'income'; date: string; description: string; category?: string | null; amount: number; paidBy?: string | null; notes?: string | null };
export type Assignment = Row & { eventYear: number; memberId: string; role: string; notes?: string | null };
export type Activity = Row & { eventYear: number; title: string; dayNumber?: number | null; date?: string | null; startTime?: string | null; location?: string | null; details?: string | null; done: boolean };
export type EventPhoto = Row & { eventYear: number; dayNumber: number; caption?: string | null; takenAt?: string | null };

export function model<T extends Row, Create extends object = Omit<T, 'id'>>(table: string, columns = '*') {
  return {
    async list(): Promise<T[]> {
      const pageSize = 500;
      const rows: T[] = [];
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await backend.from(table).select(columns).order('id').range(offset, offset + pageSize - 1);
        if (error) throw new Error(error.message);
        const page = (data ?? []) as unknown as T[];
        rows.push(...page);
        if (page.length < pageSize) return rows;
      }
    },
    async create(values: Create) {
      const { error } = await backend.from(table).insert(values);
      if (error) throw new Error(error.message);
    },
    async update({ id, ...values }: Partial<Omit<T, 'id'>> & Row) {
      const { error } = await backend.from(table).update(values).eq('id', id).select('id').single();
      if (error) throw new Error(error.message);
    },
    async delete({ id }: Row) {
      const { error } = await backend.from(table).delete().eq('id', id).select('id').single();
      if (error) throw new Error(error.message);
    },
  };
}

export const models = {
  EventYear: model<EventYear>('event_years'),
  Member: model<Member>('members'),
  LedgerEntry: model<LedgerEntry>('ledger_entries'),
  ChiwaAssignment: model<Assignment>('chiwa_assignments'),
  EventActivity: model<Activity>('event_activities'),
  EventPhoto: model<EventPhoto, Omit<EventPhoto, 'id'> & { image_data: string }>(
    'event_photos', 'id,eventYear,dayNumber,caption,takenAt',
  ),
};

export async function readPhoto(id: string) {
  const { data, error } = await backend.from('event_photos').select('image_data').eq('id', id).single();
  if (error) throw new Error(error.message);
  return (data as unknown as { image_data: string }).image_data;
}

export async function encodePhoto(file: File) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  try {
    if (!context) throw new Error('Image conversion is unavailable in this browser.');
    for (const maxSide of [1600, 1200, 900, 640]) {
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const image = canvas.toDataURL('image/jpeg', 0.8);
      if (image.startsWith('data:image/jpeg;base64,') && image.length <= 700000) return image;
    }
    throw new Error('This photo could not be compressed to fit the upload limit.');
  } finally {
    bitmap.close();
  }
}
