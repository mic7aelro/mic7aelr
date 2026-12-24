'use client';

import { useState } from 'react';
import { SHOPS, ZARA } from '@/lib/shop-link';
import styles from './Closet.module.css';

interface Shop {
  name: string;
  host: string;
  logo: string | null;
  ratio: number;
}

/** Each logo gets the same area, so a wide logo does not look larger than a square logo. */
const AREA = 1900;

/** If a logo does not load, the name of the shop shows. */
function Logo({ name, logo, ratio }: Shop) {
  const [failed, setFailed] = useState(false);
  if (failed || !logo) return <span>{name}</span>;
  const height = Math.sqrt(AREA / ratio);
  return <img src={logo} alt="" width={Math.round(height * ratio)} height={Math.round(height)} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

function Row({ id, title, shops }: { id: string; title: string; shops: readonly Shop[] }) {
  return (
    <div className={styles.shops}>
      <h3 id={id}>{title}</h3>
      <ul aria-labelledby={id} data-lenis-prevent>
        {shops.map((shop) => (
          <li key={shop.host}>
            <a href={`https://${shop.host.endsWith('.gap.com') ? '' : 'www.'}${shop.host}/`} target="_blank" rel="noopener noreferrer" aria-label={`Open ${shop.name}`}><Logo {...shop} /></a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The shops that work with the closet. Each logo opens its shop. */
export const Shops = () => (
  <>
    <Row id="copy-shops" title="At Zara, hold the photo and tap Copy" shops={[ZARA]} />
    <Row id="link-shops" title="At these shops, copy the link" shops={SHOPS} />
  </>
);
