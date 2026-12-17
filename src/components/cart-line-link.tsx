"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { CartLine } from "@/lib/cart";

// Sepet satirindan urun sayfasina (secili renkle) link - product-card.tsx'teki
// ile ayni adres. Slug henuz yoksa (eski kayitli sepet, tazeleme bekleniyor)
// link olmadan duz span cizilir.
export function CartLineLink({
  line,
  className,
  onClick,
  children
}: {
  line: Pick<CartLine, "slug" | "color">;
  className?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  if (!line.slug) return <span className={className}>{children}</span>;
  const href = line.color
    ? `/urunler/${line.slug}?renk=${encodeURIComponent(line.color)}`
    : `/urunler/${line.slug}`;
  return (
    <Link href={href} onClick={onClick} className={className}>
      {children}
    </Link>
  );
}
