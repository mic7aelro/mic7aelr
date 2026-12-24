'use client';

import { useState } from 'react';
import { SHOPS } from '@/lib/shop-link';
import styles from './Closet.module.css';

type Shop = (typeof SHOPS)[number];

/** Each logo gets the same area, so a wide logo does not look larger than a square logo. */
const AREA = 1900;

/** If a logo does not load, the name of the shop shows. */
function Logo({ name, logo, ratio }: Shop) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span>{name}</span>;
  const height = Math.sqrt(AREA / ratio);
  return <img src={logo} alt="" width={Math.round(height * ratio)} height={Math.round(height)} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

/** The shops that work with a link. Each logo opens its shop. */
export function Shops() {
  return (
    <div className={styles.shops}>
      <h3 id="link-shops">Links work with these shops</h3>
      <ul aria-labelledby="link-shops" data-lenis-prevent>
        {SHOPS.map((shop) => (
          <li key={shop.host}>
            <a href={`https://${shop.host.endsWith('.gap.com') ? '' : 'www.'}${shop.host}/`} target="_blank" rel="noopener noreferrer" aria-label={`Open ${shop.name}`}><Logo {...shop} /></a>
          </li>
        ))}
      </ul>
    </div>
  );
}
