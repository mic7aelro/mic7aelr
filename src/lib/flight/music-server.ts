/**
 * The songs for Dad's flight game. The songs stay in a private database bucket. If DAD_MUSIC_PASSCODE is set,
 * the server sends a song only to a browser that has the passcode cookie. If it is not set, the server sends
 * the songs to anyone who has the address. Use this file on the server only.
 */

import { cookies } from 'next/headers';
import { getAudioBucket } from '@/lib/christmas-files';
import { isChristmasConfigured } from '@/lib/mongodb';
import { createSessionValue, isSessionValueValid } from '@/lib/ponder-auth';

const COOKIE_NAME = 'flight_music';
const SESSION_SECONDS = 60 * 60 * 24 * 365;

export const getMusicPasscode = () => process.env.DAD_MUSIC_PASSCODE || '';
export const musicIsConfigured = () => isChristmasConfigured();

export async function canPlayMusic() {
  if (!getMusicPasscode()) return true;
  return isSessionValueValid((await cookies()).get(COOKIE_NAME)?.value, Date.now() / 1000, getMusicPasscode());
}

export async function openMusicSession() {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  (await cookies()).set(COOKIE_NAME, createSessionValue(expiresAt, getMusicPasscode()), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/christmas/music',
    maxAge: SESSION_SECONDS,
  });
}

export const getMusicBucket = () => getAudioBucket('christmas_music');
