import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminSessionProvider } from "@/components/admin/session-provider";
import { ToastProvider } from "@/components/admin/toast";
import { AdminShell } from "@/components/admin/admin-shell";
import { orderStageWhere } from "@/lib/order-stage";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);

  // Giriş sayfasında oturum yoktur; middleware zaten korumalı sayfaları yönlendirir.
  if (!session) {
    return <AdminSessionProvider>{children}</AdminSessionProvider>;
  }

  // Sidebar'daki "Mesajlar" rozeti icin okunmamis (yeni) mesaj sayisi - sadece
  // ADMIN gorur, sayim basarisiz olursa panel yine de acilir.
  const unreadMessages =
    session.user?.role === "ADMIN"
      ? await prisma.contactMessage.count({ where: { status: "YENI" } }).catch(() => 0)
      : 0;

  // Sidebar'daki "Siparişler" rozeti: yeşil = yeni (ödenmiş, görülmemiş) sipariş; yanında kırmızı
  // küçük sayı = ödemesinde dikkat gerektiren (needsAttention) siparişler. Ödenmemişler sayılmaz.
  const newOrders = await prisma.order
    .count({ where: { AND: [orderStageWhere("YENI"), { deletedAt: null }] } })
    .catch(() => 0);
  const attentionOrders = await prisma.order
    .count({ where: { needsAttention: true, deletedAt: null } })
    .catch(() => 0);

  // Sidebar'daki "İadeler" rozeti: yanit bekleyen (TALEP_EDILDI) iade/degisim talepleri.
  const openReturns = await prisma.returnRequest.count({ where: { status: "TALEP_EDILDI" } }).catch(() => 0);

  return (
    <AdminSessionProvider>
      <ToastProvider>
        <AdminShell role={session.user?.role} unreadMessages={unreadMessages} newOrders={newOrders} attentionOrders={attentionOrders} openReturns={openReturns}>{children}</AdminShell>
      </ToastProvider>
    </AdminSessionProvider>
  );
}
