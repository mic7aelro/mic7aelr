'use client';

import { ArrowSquareOut, Check, Plus, X } from '@phosphor-icons/react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { isShelf, readShopLink, SHELVES, type Shelf } from '@/lib/shop-link';
import type { Picture } from './closet-store';
import { Shops } from './Shops';
import styles from './Closet.module.css';

/** A link of a shop that does not share its photos. The next screenshot belongs to it. */
export interface WaitingLink {
  link: string;
  shop: string;
}

interface ClosetProps {
  items: Picture[];
  looks: Picture[];
  chosen: string[];
  addressOf: (id: string) => string | undefined;
  message: string | null;
  waiting: WaitingLink | null;
  reading: boolean;
  onClose: () => void;
  onFiles: (files: File[], shelf?: Shelf) => void;
  onLink: (text: string) => Promise<boolean>;
  onWear: (id: string) => void;
  onLook: (id: string) => void;
  onMove: (id: string, shelf: Shelf | undefined) => void;
  onRemove: (id: string) => void;
  /** Without this, the example is already in the closet. */
  onExample?: () => void;
}

const filesOf = (event: ChangeEvent<HTMLInputElement>) => {
  const files = [...(event.target.files ?? [])];
  event.target.value = '';
  return files;
};

const day = (at: number) => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function Closet({ items, looks, chosen, addressOf, message, waiting, reading, onClose, onFiles, onLink, onWear, onLook, onMove, onRemove, onExample }: ClosetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = [...items, ...looks].find(({ id }) => id === openId);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    // Without this, the first button gets the focus and a white frame.
    dialog.querySelector('h2')?.focus({ preventScroll: true });
  }, []);

  // The closet keeps this link for the photo that comes next. An empty box shows the Paste button again.
  useEffect(() => { if (waiting) setLink(''); }, [waiting]);

  /** With an empty box, the button reads the clipboard. It can hold a link or a copied photo. */
  async function addLink(event: FormEvent) {
    event.preventDefault();
    let text = link.trim();
    if (!text) {
      try {
        for (const entry of await navigator.clipboard.read()) {
          const type = entry.types.find((name) => name.startsWith('image/'));
          if (type) return onFiles([new File([await entry.getType(type)], 'pasted', { type })]);
          // On an iPhone, a copied photo of a shop often gives only its address.
          const words = ['text/uri-list', 'text/plain'].find((name) => entry.types.includes(name));
          if (words) text = await (await entry.getType(words)).text();
        }
      } catch {
        // The person or the browser refused the clipboard. The person can still use the box.
      }
      if (!readShopLink(text)) return linkRef.current?.focus();
      setLink(text);
    }
    if (await onLink(text)) setLink('');
  }

  const addCard = (label: string, shelf?: Shelf) => (
    <li>
      <label className={styles.add}>
        <Plus aria-hidden="true" />
        <span className={styles.hidden}>{label}</span>
        <input type="file" accept="image/*" multiple onChange={(event) => onFiles(filesOf(event), shelf)} />
      </label>
    </li>
  );

  const rail = (name: string, list: Picture[], shelf?: Shelf) => (
    <section key={name} className={styles.shelf} aria-label={name}>
      <h3>{name}{list.length > 0 && <span>{list.length}</span>}</h3>
      <ul data-lenis-prevent>
        {addCard(`Add to ${name}`, shelf)}
        {list.map(({ id, title }, i) => (
          <li key={id}>
            <button type="button" className={styles.piece} data-on={chosen.includes(id)} aria-label={title || `${name}, item ${i + 1}`} onClick={() => setOpenId(id)}>
              <img src={addressOf(id)} alt="" loading="lazy" />
              {chosen.includes(id) && <Check weight="bold" aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );

  const fresh = items.filter(({ shelf }) => !shelf);

  return (
    <dialog ref={dialogRef} className={styles.closet} aria-label="Closet" onClose={onClose} onCancel={(event) => { if (opened) { event.preventDefault(); setOpenId(null); } }}>
      <header className={styles.top}>
        <h2 tabIndex={-1}>Closet</h2>
        <button type="button" onClick={() => dialogRef.current?.close()}>Done</button>
      </header>

      <div className={styles.inside} data-lenis-prevent>
        <form className={styles.link} onSubmit={(event) => void addLink(event)}>
          <label htmlFor="shop-link">Add from a shop</label>
          <div>
            <input ref={linkRef} id="shop-link" type="text" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="https://" value={link} onChange={(event) => setLink(event.target.value)} />
            <button type="submit" disabled={reading}>{reading ? 'Looking' : link.trim() ? 'Add' : 'Paste'}</button>
          </div>
          <p role="status">{reading ? 'Jev looks for the best photo.' : message ?? 'Copy a photo or a link in a shop, then tap Paste. A screenshot also works.'}</p>
          {waiting && !reading && (
            <label className={styles.shot}>
              Add the {waiting.shop} screenshot
              <input type="file" accept="image/*" onChange={(event) => { setLink(''); onFiles(filesOf(event)); }} />
            </label>
          )}
        </form>
        <Shops />

        <section className={styles.looks} aria-label="My looks">
          <h3>My looks{looks.length > 0 && <span>{looks.length}</span>}</h3>
          {looks.length ? (
            <ul data-lenis-prevent>
              {looks.map(({ id, at }, i) => (
                <li key={id}>
                  <button type="button" aria-label={`Look ${looks.length - i} from ${day(at)}`} onClick={() => setOpenId(id)}><img src={addressOf(id)} alt="" loading="lazy" /></button>
                </li>
              ))}
            </ul>
          ) : <p>Each look that you try on hangs here.</p>}
        </section>

        {(fresh.length > 0) && rail('New', fresh)}
        {(Object.keys(SHELVES) as Shelf[]).map((shelf) => rail(SHELVES[shelf].name, items.filter((item) => item.shelf === shelf), shelf))}
        <p className={styles.note}>This closet stays in this browser. Save your favorite looks to Photos too.</p>
        {onExample && <button type="button" className={styles.example} onClick={() => { onExample(); dialogRef.current?.close(); }}>Show the Birkin example</button>}
      </div>

      {opened && (
        <div className={styles.sheet} role="group" aria-label={opened.title || 'This piece'}>
          <img src={addressOf(opened.id)} alt="" />
          <div>
            <button type="button" className={styles.shut} aria-label="Close" onClick={() => setOpenId(null)}><X weight="bold" aria-hidden="true" /></button>
            <strong>{opened.title || (opened.kind === 'look' ? `Look from ${day(opened.at)}` : opened.shop ? `${opened.shop} piece` : 'My piece')}</strong>
            {opened.link && <a href={opened.link} target="_blank" rel="noopener noreferrer">See it at {opened.shop ?? 'the shop'}<ArrowSquareOut aria-hidden="true" /></a>}
            {opened.kind === 'item' && (
              <label className={styles.move}>
                Shelf
                <select value={opened.shelf ?? ''} onChange={({ target }) => onMove(opened.id, isShelf(target.value) ? target.value : undefined)}>
                  <option value="">New</option>
                  {Object.entries(SHELVES).map(([id, { name }]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
            )}
            <div className={styles.actions}>
              <button type="button" className={styles.wear} onClick={() => { if (opened.kind === 'look') onLook(opened.id); else onWear(opened.id); dialogRef.current?.close(); }}>
                {opened.kind === 'look' ? 'Put it on' : 'Wear it'}
              </button>
              <button type="button" onClick={() => { onRemove(opened.id); setOpenId(null); }}>Remove</button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
