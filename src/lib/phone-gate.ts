/**
 * The gate of the pretend phone. A name of the nieces on /christmas opens it, and the server keeps a signed cookie.
 * Without the cookie, the server sends no call. Use this file on the server only.
 */

import { cookies } from 'next/headers';
import { CHRISTMAS_PRESENTS } from '@/data/christmas';
import { findByName } from '@/lib/christmas-names';
import { isChristmasConfigured } from '@/lib/mongodb';
import { createSessionValue, isSessionValueValid } from '@/lib/ponder-auth';

const COOKIE_NAME = 'christmas_phone';
const SESSION_SECONDS = 60 * 60 * 24 * 365;
/** The key comes from a secret that only the server has. */
const key = () => (process.env.MONGODB_URI ? `christmas-phone:${process.env.MONGODB_URI}` : '');

export const ownsPhone = (name: string) => findByName(CHRISTMAS_PRESENTS, name)?.present.id === 'nieces';

export async function phoneIsOpen() {
  return isChristmasConfigured() && isSessionValueValid((await cookies()).get(COOKIE_NAME)?.value, Date.now() / 1000, key());
}

export async function openPhone() {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  (await cookies()).set(COOKIE_NAME, createSessionValue(expiresAt, key()), {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: SESSION_SECONDS,
  });
}
