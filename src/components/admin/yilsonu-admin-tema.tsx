"use client";

import { useEffect, useSyncExternalStore } from "react";
import { YilsonuMuhur } from "@/components/yilsonu/muhur";

// Admin paneli kampanya temasi: vurgu rengi (admin-accent), etkin menu baglantisi,
// dugmeler ve kucuk ayrintilar gece mavisi + sampanya altinina doner; zeminler
// degismez. Tercih yalniz bu tarayicida tutulur (DB'ye yazilmaz). Uygulayici tum
// admin sayfalarinda (admin-shell.tsx), anahtar /admin/yilsonu-indirimi'de.
// Stiller globals.css html.yilsonu-admin-tema altinda.
const KEY = "bm_yilsonu_admin_tema";
const EVENT = "bm-yilsonu-admin-tema";
const CLASS = "yilsonu-admin-tema";
// Depolama kullanilamazsa tercih yalniz bu sayfa acikken bellekte tutulur.
let memory: boolean | null = null;

function read(): boolean {
  try {
    return memory ?? localStorage.getItem(KEY) === "1";
  } catch {
    return memory ?? false;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function useTema(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}

// Tum admin sayfalarinda: tercihe gore <html>'e sinif ekler/kaldirir.
export function YilsonuAdminTemaUygula() {
  const on = useTema();
  useEffect(() => {
    document.documentElement.classList.toggle(CLASS, on);
  }, [on]);
  return null;
}

// /admin/yilsonu-indirimi'deki anahtar.
export function YilsonuAdminTemaDugmesi() {
  const on = useTema();
  const toggle = () => {
    try {
      localStorage.setItem(KEY, on ? "0" : "1");
      memory = null;
    } catch {
      memory = !on;
    }
    window.dispatchEvent(new Event(EVENT));
  };
  return (
    <div className="flex items-center gap-3">
      {on && <YilsonuMuhur size="sm" />}
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
          on
            ? "border-[#C9A24A] bg-[#FBF3DF] text-[#1B2A4A] hover:bg-[#F6E9C6]"
            : "border-[#1B2A4A] bg-[#1B2A4A] text-[#E8C77A] hover:bg-[#101C36]"
        }`}
      >
        {on ? "Panel renklerini normale döndür" : "Paneli kampanya renklerine geçir"}
      </button>
    </div>
  );
}
