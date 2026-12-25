'use client';

import { Camera, Check, CoatHanger, DownloadSimple, Plus } from '@phosphor-icons/react';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { MOST_ITEMS } from '@/lib/closet';
import { isPhotoLink, readShopLink, shopName, type Shelf, type ShopItem } from '@/lib/shop-link';
import { getLenis } from '../../SmoothScroll';
import { BackLink } from '../BackLink';
import { useBrowserColor } from '../useBrowserColor';
import { Closet, type WaitingLink } from './Closet';
import { EXAMPLE_LOOK, holdCloset, keepPicture, loadExample, readPictures, removePicture, shrink, toDataUrl, wantsExample, type Picture } from './closet-store';
import { Compare } from './Compare';
import { drawVelvet } from './velvet';
import styles from './FittingRoom.module.css';

type Tab = 'item' | 'look';

/** The curtain needs this time to close before the picture behind it changes. */
const CURTAIN_MS = 1100;

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Gives each picture an address for the page and removes the address later. */
function useAddresses(pictures: Picture[]) {
  const known = useRef(new Map<string, { image: string; before?: string }>());
  const addresses = useMemo(() => {
    const map = known.current;
    for (const { id, image, before } of pictures) if (!map.has(id)) map.set(id, { image: URL.createObjectURL(image), before: before && URL.createObjectURL(before) });
    return map;
  }, [pictures]);
  useEffect(() => () => {
    for (const { image, before } of known.current.values()) {
      URL.revokeObjectURL(image);
      if (before) URL.revokeObjectURL(before);
    }
    known.current.clear();
  }, []);
  return (id: string | undefined) => (id === undefined ? undefined : addresses.get(id));
}

export function FittingRoom() {
  const [pictures, setPictures] = useState<Picture[] | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [lookId, setLookId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('item');
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(true);
  const [inCloset, setInCloset] = useState(false);
  const [waiting, setWaiting] = useState<WaitingLink | null>(null);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const curtainRefs = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)];
  const mirrorRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<AbortController | null>(null);

  useBrowserColor('#1d1016');

  const all = useMemo(() => pictures ?? [], [pictures]);
  const addressOf = useAddresses(all);
  const me = all.find(({ kind }) => kind === 'me');
  const items = all.filter(({ kind }) => kind === 'item');
  const looks = all.filter(({ kind }) => kind === 'look');
  const look = looks.find(({ id }) => id === lookId);

  /** Hang the example in the room. Her own photo stays when she already has one. */
  const showExample = useCallback(async (own: Picture[]) => {
    const example = (await loadExample()).filter(({ kind }) => kind !== 'me' || !own.some((picture) => picture.kind === 'me'));
    const ids = example.map(({ id }) => id);
    setPictures([...example, ...own.filter(({ id }) => !ids.includes(id))]);
    setChosen(['example-bag']);
    setTab('item');
    setLookId(EXAMPLE_LOOK);
    await Promise.all(example.map(keepPicture)).catch(() => undefined);
  }, []);

  useEffect(() => {
    let left = false;
    void readPictures().catch(() => []).then(async (found) => {
      if (left) return;
      if (found.length || !wantsExample()) setPictures(found);
      else await showExample([]).catch(() => setPictures([]));
      setTimeout(() => setClosed(false), 350);
    });
    return () => {
      left = true;
      requestRef.current?.abort();
    };
  }, [showExample]);

  useEffect(() => {
    const mirror = mirrorRef.current;
    if (!mirror) return;
    const observer = new ResizeObserver(() => {
      curtainRefs.forEach(({ current }, i) => { if (current) drawVelvet(current, mirror.clientWidth * 0.54, mirror.clientHeight, 11 + i * 23); });
    });
    observer.observe(mirror);
    return () => observer.disconnect();
    // The refs stay the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const add = useCallback(async (picture: Picture) => {
    setPictures((old) => [picture, ...(old ?? []).filter(({ id }) => id !== picture.id)]);
    try {
      await keepPicture(picture);
      void holdCloset();
    } catch {
      setProblem('This browser has no space to keep the picture. It stays until you close the page.');
    }
  }, []);

  const addItems = useCallback(async (files: File[], shelf?: Shelf) => {
    if (!files.length) return;
    setProblem(null);
    setTab('item');
    for (const [i, file] of files.entries()) {
      try {
        const item: Picture = { id: newId(), kind: 'item', at: Date.now(), image: await shrink(file, 1100), shelf, ...(i === 0 && waiting) };
        await add(item);
        setWaiting(null);
        // In the closet, she stores a piece. In the room, she wants to wear it.
        if (!inCloset) setChosen((old) => (old.length < MOST_ITEMS ? [...old, item.id] : old));
      } catch {
        setProblem('One file is not a picture. Use a screenshot or a photo.');
      }
    }
  }, [add, waiting, inCloset]);

  /** Read a shop page on the server. The value is true when the item hangs in the closet. */
  const addLink = useCallback(async (text: string) => {
    const link = readShopLink(text);
    // A copied photo belongs to the link that came before it from the same shop.
    const photo = link !== null && isPhotoLink(link);
    const page = !photo ? link?.href : waiting?.shop === shopName(link) ? waiting.link : undefined;
    setWaiting(null);
    if (!link) {
      setProblem('That is not a shop link. Copy the link of one item.');
      return false;
    }
    setProblem(null);
    setReading(true);
    try {
      const response = await fetch('/api/christmas/closet/link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ link: link.href }) });
      const data = await response.json().catch(() => null) as (Partial<ShopItem> & Partial<WaitingLink> & { error?: string }) | null;
      if (!response.ok || !data?.image) {
        if (data?.link && data.shop) setWaiting({ link: data.link, shop: data.shop });
        setProblem(data?.error ?? 'The closet did not read this link. Add a screenshot.');
        return false;
      }
      const image = await (await fetch(data.image)).blob();
      const item: Picture = { id: newId(), kind: 'item', at: Date.now(), image, shelf: data.shelf ?? undefined, title: data.title || undefined, shop: data.shop, link: page };
      await add(item);
      return true;
    } catch {
      setProblem('The internet did not answer. Check the connection and try again.');
      return false;
    } finally {
      setReading(false);
    }
  }, [add, waiting]);

  // On a computer, a screenshot or a link can come from the clipboard.
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      const files = [...(event.clipboardData?.files ?? [])].filter(({ type }) => type.startsWith('image/'));
      if (files.length) void addItems(files);
      else if (!(event.target instanceof HTMLInputElement)) {
        const text = event.clipboardData?.getData('text/plain') ?? '';
        if (readShopLink(text)) {
          setInCloset(true);
          void addLink(text);
        }
      }
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, [addItems, addLink]);

  /** Read the files of an input. Then the same file can come again. */
  const filesOf = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    return files;
  };

  async function changeMe(event: ChangeEvent<HTMLInputElement>) {
    const [file] = filesOf(event);
    if (!file) return;
    setProblem(null);
    try {
      const picture: Picture = { id: newId(), kind: 'me', at: Date.now(), image: await shrink(file, 1536, 0.88) };
      if (me) void removePicture(me.id).catch(() => undefined);
      setPictures((old) => (old ?? []).filter(({ kind }) => kind !== 'me'));
      setLookId(null);
      await add(picture);
    } catch {
      setProblem('That file is not a picture. Use another photo.');
    }
  }

  function remove(id: string) {
    void removePicture(id).catch(() => undefined);
    setPictures((old) => (old ?? []).filter((picture) => picture.id !== id));
    setChosen((old) => old.filter((item) => item !== id));
    if (id === lookId) setLookId(null);
  }

  function move(id: string, shelf: Shelf | undefined) {
    const item = items.find((picture) => picture.id === id);
    if (!item) return;
    const moved = { ...item, shelf };
    setPictures((old) => (old ?? []).map((picture) => (picture.id === id ? moved : picture)));
    keepPicture(moved).catch(() => setProblem('The browser did not keep this change.'));
  }

  function wear(id: string) {
    const shelfOf = (item: string) => items.find((picture) => picture.id === item)?.shelf;
    const shelf = shelfOf(id);
    // She can wear two tops, but only one dress, one pair of shoes, one bag and one bottom.
    const single = shelf && shelf !== 'tops' && shelf !== 'extras';
    setTab('item');
    setLookId(null);
    setChosen((old) => [...old.filter((item) => item !== id && !(single && shelfOf(item) === shelf)), id].slice(-MOST_ITEMS));
  }

  /** On a phone, the mirror and the rack do not fit on one screen. This function shows the part that matters now. */
  function goTo(part: 'mirror' | 'rack') {
    const immediate = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The page gets its new height first.
    requestAnimationFrame(() => {
      const top = part === 'mirror' ? 0 : document.documentElement.scrollHeight;
      const lenis = getLenis();
      lenis?.resize();
      if (lenis) lenis.scrollTo(top, { immediate, duration: 0.8 });
      else window.scrollTo({ top, behavior: immediate ? 'auto' : 'smooth' });
    });
  }

  async function tryOn() {
    const clothes = chosen.map((id) => items.find((item) => item.id === id)).filter((item): item is Picture => Boolean(item));
    if (busy || !me || !clothes.length) return;
    setProblem(null);
    setBusy(true);
    setClosed(true);
    goTo('mirror');
    const request = new AbortController();
    requestRef.current = request;
    const curtain = new Promise((resolve) => setTimeout(resolve, CURTAIN_MS));
    try {
      const response = await fetch('/api/christmas/closet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photo: await toDataUrl(me.image), clothes: await Promise.all(clothes.map(({ image }) => toDataUrl(image))), names: clothes.map(({ title }) => title ?? '') }),
        signal: request.signal,
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(data?.error ?? 'The look did not arrive. Try again.');
      }
      const image = await shrink(await response.blob(), 2048, 0.92);
      const made: Picture = { id: newId(), kind: 'look', at: Date.now(), image, before: me.image };
      await add(made);
      await curtain;
      setLookId(made.id);
    } catch (error) {
      if (!request.signal.aborted) setProblem(error instanceof TypeError ? 'The internet did not answer. Check the connection and try again.' : error instanceof Error ? error.message : 'Try again.');
      await curtain;
      // The rack holds the message about the problem.
      if (!request.signal.aborted) goTo('rack');
    } finally {
      requestRef.current = null;
      setBusy(false);
      // The new picture loads behind the curtain.
      setTimeout(() => setClosed(false), 250);
    }
  }

  async function saveLook() {
    if (!look) return;
    const file = new File([look.image], 'my-look.jpg', { type: 'image/jpeg' });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
    const link = document.createElement('a');
    link.href = addressOf(look.id)?.image ?? '';
    link.download = file.name;
    link.click();
  }

  const lookAddress = addressOf(look?.id);
  const shown = lookAddress?.image ?? addressOf(me?.id)?.image;
  const list = tab === 'item' ? items : looks;
  const hint = problem ?? (busy ? ''
    : !me ? 'Your photos stay here until you try clothes on. The AI service does not train on them.'
      : !items.length ? 'Add screenshots of clothes, shoes or bags from any shop.'
        : look?.id === EXAMPLE_LOOK ? 'Drag the line to see before and after. Then tap “Take it off” and try something new.'
        : look ? 'Drag the line to see before and after. If something looks off, the AI got it wrong, not you.'
          : chosen.length ? `Choose up to ${MOST_ITEMS} items to wear together.` : 'Choose an item.');

  return (
    <div className={styles.room}>
      <header className={styles.top}>
        <BackLink />
        <h1>Marla&rsquo;s fitting room</h1>
      </header>

      <div className={styles.stage}>
        <div className={styles.wall}>
          <div ref={mirrorRef} className={styles.mirror} data-closed={closed}>
            <div className={styles.glass}>
              {lookAddress?.before
                ? <Compare key={look?.id} before={lookAddress.before} after={lookAddress.image} rest={look?.id === EXAMPLE_LOOK ? 40 : 9} ready={!closed} />
                : shown && <img src={shown} alt="You" />}
              {pictures && !me && (
                <label className={styles.empty}>
                  <Camera weight="light" aria-hidden="true" />
                  <strong>Add a photo of you</strong>
                  <span>Show your body from head to feet.</span>
                  <input type="file" accept="image/*" onChange={(event) => void changeMe(event)} />
                </label>
              )}
            </div>
            <div className={styles.drapes} aria-hidden="true">
              <canvas ref={curtainRefs[0]} className={styles.left} />
              <canvas ref={curtainRefs[1]} className={styles.right} />
            </div>
            <div className={styles.frame} aria-hidden="true" />
          </div>
        </div>
        <div className={styles.tools}>
          <p role="status">{busy && 'The AI makes your look. Wait about a minute.'}</p>
          {me && !busy && (look ? (
            <>
              <button type="button" onClick={() => void saveLook()}><DownloadSimple aria-hidden="true" />Save</button>
              <button type="button" onClick={() => setLookId(null)}>Take it off</button>
            </>
          ) : (
            <label>Change my photo<input type="file" accept="image/*" onChange={(event) => void changeMe(event)} /></label>
          ))}
        </div>
      </div>

      <section className={styles.rack} aria-label="Clothes and looks">
        <div className={styles.tabs}>
          <button type="button" aria-pressed={tab === 'item'} onClick={() => { setTab('item'); }}>Clothes</button>
          <button type="button" aria-pressed={tab === 'look'} onClick={() => { setTab('look'); }}>My looks{looks.length ? ` (${looks.length})` : ''}</button>
          <button type="button" className={styles.door} disabled={busy} onClick={() => { setProblem(null); setInCloset(true); }}><CoatHanger aria-hidden="true" />Closet</button>
        </div>
        <ul data-lenis-prevent>
          {tab === 'item' && (
            <li>
              <label className={styles.add}>
                <Plus aria-hidden="true" />
                Add clothes
                <input type="file" accept="image/*" multiple disabled={busy} onChange={(event) => void addItems(filesOf(event))} />
              </label>
            </li>
          )}
          {list.map(({ id, title }, i) => {
            const on = tab === 'item' ? chosen.includes(id) : id === lookId;
            const name = title || (tab === 'item' ? `item ${items.length - i}` : `look ${looks.length - i}`);
            return (
              <li key={id} data-on={on}>
                <button
                  type="button"
                  className={styles.hanger}
                  aria-pressed={on}
                  aria-label={`Choose ${name}`}
                  disabled={busy}
                  onClick={() => {
                    if (tab === 'look') {
                      setLookId(id);
                      goTo('mirror');
                    } else setChosen((old) => (old.includes(id) ? old.filter((item) => item !== id) : [...old, id].slice(-MOST_ITEMS)));
                  }}
                >
                  <img src={addressOf(id)?.image} alt="" />
                  {on && <span aria-hidden="true"><Check weight="bold" /></span>}
                </button>
              </li>
            );
          })}
          {tab === 'look' && !looks.length && <li className={styles.none}>Your looks show here.</li>}
        </ul>
        <p role="status" data-problem={Boolean(problem)}>{hint}</p>
        <button type="button" className={styles.primary} disabled={busy || !me || !chosen.length} onClick={() => void tryOn()}>
          {busy ? 'Getting dressed' : chosen.length > 1 ? `Try on ${chosen.length} items` : 'Try it on'}
        </button>
      </section>

      {inCloset && (
        <Closet
          items={items}
          looks={looks}
          chosen={chosen}
          addressOf={(id) => addressOf(id)?.image}
          message={problem}
          waiting={waiting}
          reading={reading}
          onClose={() => { setInCloset(false); setProblem(null); }}
          onFiles={(files, shelf) => void addItems(files, shelf)}
          onLink={addLink}
          onWear={wear}
          onLook={(id) => { setTab('look'); setLookId(id); goTo('mirror'); }}
          onExample={looks.some(({ id }) => id === EXAMPLE_LOOK) ? undefined : () => { showExample(all).catch(() => setProblem('The example did not load. Try again.')); }}
          onMove={move}
          onRemove={remove}
        />
      )}
    </div>
  );
}
