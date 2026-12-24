import { getChristmasDatabase } from '@/lib/mongodb';

/** Count one look or one link of today for all visitors. The value is false when the day has none left. */
export async function takeOne(kind: 'looks' | 'links', most: number) {
  const days = (await getChristmasDatabase()).collection<{ _id: string; looks?: number; links?: number }>('christmas_closet_days');
  const day = await days.findOneAndUpdate({ _id: new Date().toISOString().slice(0, 10) }, { $inc: { [kind]: 1 } }, { upsert: true, returnDocument: 'after' });
  return (day?.[kind] ?? 1) <= most;
}
