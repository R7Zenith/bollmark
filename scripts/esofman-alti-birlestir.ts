// Tek seferlik betik: "Eşofman" kategorisindeki urunleri "Eşofman Altı"na tasir
// ve bos kalan "Eşofman" kategorisini siler (iki kategori ayni urun tipini
// gosteriyordu). KOD3 eslemeleri ve kuponlar da tasinir. Idempotent: "Eşofman"
// kategorisi yoksa hicbir sey yapmadan cikar.
import "dotenv/config";
import { prisma } from "../src/lib/prisma";

async function main() {
  const [from, to] = await Promise.all([
    prisma.category.findUnique({ where: { slug: "esofman" } }),
    prisma.category.findUnique({ where: { slug: "esofman-alti" } })
  ]);
  if (!from) {
    console.log('"Eşofman" kategorisi yok - birleştirilecek bir şey yok.');
    return;
  }
  if (!to) throw new Error('"Eşofman Altı" kategorisi bulunamadı.');

  await prisma.$transaction(async (tx) => {
    const children = await tx.category.count({ where: { parentId: from.id } });
    if (children > 0) throw new Error(`"Eşofman" altında ${children} alt kategori var, iptal.`);

    const moved = await tx.product.updateMany({ where: { categoryId: from.id }, data: { categoryId: to.id } });
    await tx.categoryKodMapping.updateMany({ where: { categoryId: from.id }, data: { categoryId: to.id } });
    const coupons = await tx.coupon.findMany({ where: { categoryIds: { has: from.id } } });
    for (const c of coupons) {
      const ids = [...new Set(c.categoryIds.map((id) => (id === from.id ? to.id : id)))];
      await tx.coupon.update({ where: { id: c.id }, data: { categoryIds: ids } });
    }
    await tx.category.delete({ where: { id: from.id } });
    console.log(`${moved.count} ürün "Eşofman" -> "Eşofman Altı" taşındı, ${coupons.length} kupon güncellendi, "Eşofman" silindi.`);
  });
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
