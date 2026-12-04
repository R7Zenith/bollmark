import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/require-customer";
import { formatDate, formatPrice } from "@/lib/format";
import { orderStatusLabel, type OrderStatus } from "@/lib/status";
import { TR_MOBILE_ERROR, formatTrMobile } from "@/lib/phone";
import { addPhone } from "./actions";

const sectionTitle = "font-display text-xl";
const textLink = "text-[10px] uppercase tracking-[1px] underline text-ink/60 hover:text-ink";

export default async function HesapPage({ searchParams }: { searchParams: Promise<{ telefon?: string }> }) {
  const { telefon } = await searchParams;
  const session = await requireCustomer();
  const customerId = session.user!.id!;

  const [customer, orderCount, addressCount, recentOrders, defaultAddress] = await Promise.all([
    prisma.customer.findUnique({ where: { id: customerId }, select: { name: true, email: true, phone: true, loyaltyPoints: true } }),
    prisma.order.count({ where: { customerId, deletedAt: null } }),
    prisma.customerAddress.count({ where: { customerId } }),
    prisma.order.findMany({ where: { customerId, deletedAt: null }, orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.customerAddress.findFirst({ where: { customerId, isDefault: true } })
  ]);

  const stats = [
    { label: "Sipariş", value: orderCount, href: "/hesap/siparislerim" },
    { label: "Puan", value: customer?.loyaltyPoints ?? 0, href: "/hesap/puanlarim" },
    { label: "Adres", value: addressCount, href: "/hesap/adreslerim" }
  ];

  return (
    <div className="space-y-12">
      {customer && !customer.phone && (
        <form action={addPhone} className="rounded-lg bg-image-bg p-6">
          <label htmlFor="hesap-phone" className="text-[10px] font-medium uppercase tracking-[1px] text-ink">
            Telefon numaranı ekle
          </label>
          <p className="mt-1 text-xs text-ink/60">Siparişlerinle ilgili sana ulaşabilmemiz için gerekli.</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              id="hesap-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="05xx xxx xx xx"
              required
              aria-invalid={telefon === "hata" || undefined}
              aria-describedby={telefon === "hata" ? "hesap-phone-hata" : undefined}
              className="h-12 w-full rounded-lg border border-line bg-white px-4 text-xs sm:flex-1"
            />
            <button className="rounded-full bg-ink px-6 py-4 text-[10px] uppercase tracking-[1px] text-white transition-colors hover:bg-ink/85">
              Kaydet
            </button>
          </div>
          {telefon === "hata" && (
            <p id="hesap-phone-hata" role="alert" className="mt-3 text-sm text-red-600">
              {TR_MOBILE_ERROR}
            </p>
          )}
        </form>
      )}
      {customer?.phone && telefon === "kaydedildi" && (
        <p role="status" className="rounded-lg bg-[#eef7f0] px-4 py-3 text-sm text-[#1f6b3a]">
          Telefon numaran kaydedildi.
        </p>
      )}

      <div className="grid grid-cols-3 divide-x divide-ink/10 rounded-lg bg-image-bg">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="group px-4 py-6 transition-colors hover:bg-ink/[0.03] sm:px-8 sm:py-7">
            <p className="text-[10px] uppercase tracking-[1px] text-ink/55">{s.label}</p>
            <p className="mt-2 font-display text-3xl tabular-nums tracking-[-0.5px] sm:text-4xl">{s.value}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-12 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] xl:gap-16">
        <section>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className={sectionTitle}>Son siparişler</h2>
            {recentOrders.length > 0 && (
              <Link href="/hesap/siparislerim" className={textLink}>
                Tümünü gör
              </Link>
            )}
          </div>
          {recentOrders.length === 0 ? (
            <div className="mt-5 rounded-lg border border-dashed border-line px-6 py-10 text-center">
              <p className="text-sm text-ink/70">Henüz siparişin yok.</p>
              <Link
                href="/urunler"
                className="mt-5 inline-block rounded-full bg-ink px-6 py-4 text-[10px] uppercase tracking-[1px] text-white transition-colors hover:bg-ink/85"
              >
                Alışverişe başla
              </Link>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-line border-y border-line">
              {recentOrders.map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-4 py-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{order.orderNumber}</p>
                    <p className="mt-0.5 text-xs text-ink/50">{formatDate(order.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="tabular-nums">{formatPrice(order.totalCents)}</p>
                    <p className="mt-0.5 text-xs text-ink/50">{orderStatusLabel[order.status as OrderStatus] ?? order.status}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-10">
          <section>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={sectionTitle}>Hesap bilgilerim</h2>
              <Link href="/hesap/bilgilerim" className={textLink}>
                Düzenle
              </Link>
            </div>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-ink/50">Ad soyad</dt>
                <dd className="text-right">{customer?.name}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink/50">Telefon</dt>
                <dd className="text-right">{customer?.phone ? formatTrMobile(customer.phone) : "—"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="shrink-0 text-ink/50">E-posta</dt>
                <dd className="min-w-0 break-all text-right">{customer?.email}</dd>
              </div>
            </dl>
          </section>

          <section>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={sectionTitle}>Varsayılan adres</h2>
              <Link href="/hesap/adreslerim" className={textLink}>
                {defaultAddress ? "Adreslerim" : "Adres ekle"}
              </Link>
            </div>
            {defaultAddress ? (
              <div className="mt-5 text-sm leading-relaxed">
                <p className="font-medium">{defaultAddress.label}</p>
                <p className="mt-1 text-ink/70">
                  {defaultAddress.name} · {defaultAddress.phone}
                </p>
                <p className="text-ink/55">
                  {defaultAddress.address}, {defaultAddress.district} / {defaultAddress.city} {defaultAddress.postalCode}
                </p>
              </div>
            ) : (
              <p className="mt-5 text-sm text-ink/60">Kayıtlı adresin yok. Adres eklersen ödeme daha hızlı olur.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
