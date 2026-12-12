// Dilvin "Linkle Ekle" yerel karsiligi: dilvin.com.tr Vercel'den gelen istegi Cloudflare ile
// 403 ile reddediyor ve yerelde R2 yazma anahtari yok. Bu betik fotograflari yerelden ceker,
// JPEG'e sikistirip public/urun-gorselleri/dilvin/ altina yazar ve urunun secilen rengine baglar.
// Kullanim: npx tsx scripts/dilvin-link-gorsel.mts "<urun kodu>" "<renk>" "<dilvin linki>"
import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import * as cheerio from "cheerio";
import { compressImage } from "../src/lib/image-compress";

const [code, colorLabel, url] = process.argv.slice(2);
if (!code || !colorLabel || !url) throw new Error('Kullanim: "<urun kodu>" "<renk>" "<link>"');

const { prisma } = await import("../src/lib/prisma");
const product = await prisma.product.findFirst({
  where: { code },
  select: { id: true, name: true, variants: { select: { options: { select: { value: { select: { id: true, value: true, attribute: { select: { name: true } } } } } } } } }
});
if (!product) throw new Error(`Urun yok: ${code}`);
const color = product.variants.flatMap((v) => v.options).map((o) => o.value).find((v) => v.attribute.name === "Renk" && v.value === colorLabel);
if (!color) throw new Error(`Renk yok: ${colorLabel}`);

const init = { headers: { "User-Agent": "Mozilla/5.0 (compatible; BollmarkImportBot/1.0; +https://www.bollmark.com)" } };
const origin = new URL(url).origin;
const $ = cheerio.load(await (await fetch(url, init)).text());
let first: string | undefined;
$('script[type="application/ld+json"]').each((_, el) => {
  try {
    const ld = JSON.parse($(el).contents().text());
    if (!first && ld?.["@type"] === "Product") first = new URL([ld.image].flat()[0], origin).href;
  } catch {}
});
const folder = first?.match(/^.*\/productimages\/\d+\/original\//)?.[0];
if (!first || !folder) throw new Error("Sayfada urun fotografi bulunamadi");
const sources = [...new Set([first, ...$("img[data-src]").map((_, el) => new URL($(el).attr("data-src")!, origin).href).get().filter((u) => u.startsWith(folder))])];

const slug = (s: string) => s.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const dir = "public/urun-gorselleri/dilvin";
await mkdir(dir, { recursive: true });
const offset = await prisma.productOptionImage.count({ where: { productId: product.id, valueId: color.id } });
const urls: string[] = [];
for (const src of sources.slice(0, 16)) {
  const { jpeg } = await compressImage(Buffer.from(await (await fetch(src, init)).arrayBuffer()));
  const name = `${slug(code)}-${slug(colorLabel)}-${offset + urls.length}.jpg`;
  await writeFile(`${dir}/${name}`, jpeg);
  urls.push(`/urun-gorselleri/dilvin/${name}`);
}
await prisma.productOptionImage.createMany({
  data: urls.map((u, i) => ({ productId: product.id, valueId: color.id, url: u, alt: `${product.name} - ${colorLabel}`, position: offset + i }))
});
console.log(`${urls.length} fotograf eklendi:`, urls);
await prisma.$disconnect();
