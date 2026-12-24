/** The contacts in the pretend phone. The calls are in a private database bucket, and `scripts/upload-phone-calls.mjs` puts them there. */

export interface Contact {
  id: string;
  name: string;
  place: string;
  /** The id of a video on YouTube. Only its picture is in use, for the portrait. */
  video: string;
  /** The middle and the half width of the face in the picture of the video. The picture is 1280 by 720. */
  face: { x: number; y: number; half: number };
  color: string;
  /** A film fills the screen. A voice call has only sound, so it shows the portrait. */
  look: 'film' | 'voice';
}

export const CONTACTS: Contact[] = [
  { id: 'spider-man', name: 'Spider-Man', place: 'New York', video: 'DbO-U6uAboQ', face: { x: 640, y: 172, half: 96 }, color: '#b3202c', look: 'voice' },
  { id: 'mickey', name: 'Mickey Mouse', place: 'The Clubhouse', video: 'OBQJ4WMwefE', face: { x: 640, y: 316, half: 134 }, color: '#8a4fa8', look: 'film' },
  { id: 'bluey', name: 'Bluey', place: 'Brisbane', video: 'H2Aox24Jo1Q', face: { x: 648, y: 322, half: 100 }, color: '#2f7fb8', look: 'voice' },
];

/** The picture stays on the server of YouTube, so this repository holds no pictures of the characters. */
export const pictureOf = ({ video }: Contact) => `https://i.ytimg.com/vi/${video}/maxres1.jpg`;
