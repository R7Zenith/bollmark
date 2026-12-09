"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

// Yilsonu Indirimi aktifken anasayfa hero'su yalniz bu video (bkz. home-hero.tsx ve
// docs/reklam/yilsonu-edit-reels/ANASAYFA-VIDEO-PLANI.md). Masaustunde 16:9, mobilde 9:16;
// ses yok, sonu basina dikissiz doner. Poster videonun ilk karesi: ilk boyamada (LCP)
// poster gorunur, video oynamaya baslayinca ustune gelir; gecis fark edilmez.
// "Hareketi azalt" tercihine bakilmaz, video her durumda oynar (kullanici istegi, 9 Aralik; carousel ile ayni).
const DIR = "/anasayfa/yilsonu";
const VIDEO = { desktop: `${DIR}/yilsonu-edit-16x9-anasayfa.mp4`, mobile: `${DIR}/yilsonu-edit-9x16-anasayfa.mp4` };
const POSTER = { desktop: `${DIR}/yilsonu-edit-16x9-anasayfa-poster.webp`, mobile: `${DIR}/yilsonu-edit-9x16-anasayfa-poster.webp` };
const DESKTOP_MQ = "(min-width: 768px)"; // home-slide.tsx'teki <picture> kirilimiyla ayni

export function HeroYilsonuVideo() {
  // Yalniz ekrana uyan dosya iner: kaynak mount'tan sonra secilir (<source media> destegine guvenilmez).
  const [src, setSrc] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_MQ);
    const pick = () => {
      setPlaying(false);
      setSrc(mq.matches ? VIDEO.desktop : VIDEO.mobile);
    };
    pick();
    mq.addEventListener("change", pick);
    return () => mq.removeEventListener("change", pick);
  }, []);

  // React "muted"i yalniz ozellik olarak yazar; iOS Safari otomatik oynatma icin niteligi de ister.
  const videoRef = useCallback((el: HTMLVideoElement | null) => {
    if (!el) return;
    el.muted = true;
    el.setAttribute("muted", "");
    el.play().catch(() => {}); // engellenirse poster kalir
  }, []);

  return (
    // Dar pencere: video olcegi/orani degismez, ortadan gorunur; ust/alt kirpilir (kullanici istegi, 9 Aralik).
    <div className="relative h-[80svh] overflow-hidden bg-[#F3F0E9]">
      <picture>
        <source media={DESKTOP_MQ} srcSet={POSTER.desktop} />
        <img
          src={POSTER.mobile}
          alt=""
          loading="eager"
          fetchPriority="high"
          decoding="sync"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </picture>
      {src && (
        <video
          key={src}
          ref={videoRef}
          src={src}
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
          aria-hidden="true"
          onPlaying={() => setPlaying(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${playing ? "opacity-100" : "opacity-0"}`}
        />
      )}
      <Link href="/urunler" aria-label="Yılsonu İndirimi: tüm ürünlerde net %40, ürünlere git" className="absolute inset-0 z-10" />
    </div>
  );
}
