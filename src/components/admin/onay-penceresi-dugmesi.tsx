"use client";

import { useState } from "react";

// Sayfa ici onay penceresi: tiklaninca acilir, "Onayla" formu gonderir.
// (window.confirm yerine: metin uzun ve uyari icerebilir.)
export function OnayPenceresiDugmesi({
  action,
  label,
  className,
  title,
  message,
  warning,
  confirmLabel,
  confirmClassName
}: {
  action: () => Promise<void>;
  label: string;
  className: string;
  title: string;
  message: string;
  warning?: string | null;
  confirmLabel: string;
  confirmClassName: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={title}>
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="mt-3 text-sm leading-relaxed">{message}</p>
            {warning && <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">{warning}</p>}
            <form action={action} className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                className="rounded-md border border-admin-border px-4 py-2.5 text-sm font-medium"
                onClick={() => setOpen(false)}
              >
                Vazgeç
              </button>
              <button type="submit" className={confirmClassName}>
                {confirmLabel}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
