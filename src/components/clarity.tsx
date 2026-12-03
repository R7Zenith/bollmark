"use client";

import { useEffect } from "react";
import Script from "next/script";
import { CLARITY_PROJECT_ID, clarity, initClarityQueue } from "@/lib/clarity";
import { useEfsane, useYilsonu } from "@/components/efsane-cuma/efsane-context";
import { setYilsonuTracking } from "@/lib/meta/track";

// Yalniz (site) layout'unda render edilir - /admin ve (gate) ayri kok layout'larda,
// orada hic yok. Rizadan bagimsiz (bkz. lib/clarity.ts). lazyOnload: betik sayfa
// yuklendikten sonra tarayici bosta iken iner (bkz. docs/reklam/clarity-kurulum-raporu.md).
export function Clarity() {
  const { active } = useEfsane();
  const { active: yilsonu } = useYilsonu();
  // Render sirasinda: sayfa bilesenlerinin ilk efektlerindeki olaylar (ViewContent) da indirimli gitsin.
  setYilsonuTracking(yilsonu);

  useEffect(() => {
    initClarityQueue();
  }, []);

  useEffect(() => {
    if (active) clarity("set", "kampanya", "muhtesem-kasim");
  }, [active]);

  useEffect(() => {
    if (yilsonu) clarity("set", "kampanya", "yilsonu-indirimi");
  }, [yilsonu]);

  if (!CLARITY_PROJECT_ID) return null;
  return <Script id="ms-clarity-tag" src={`https://www.clarity.ms/tag/${CLARITY_PROJECT_ID}`} strategy="lazyOnload" />;
}
