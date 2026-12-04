"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/require-customer";
import { normalizeTrMobile } from "@/lib/phone";

const PATH = "/hesap/bilgilerim";

// Ad soyad + telefon. Kayit formuyla ayni kurallar (ad en az 2 karakter, telefon
// zorunlu TR cep). Yalniz oturumdaki uyenin kendi kaydi guncellenir. E-posta burada
// degismez (giris kimligi; kullanici karari 2026-12-04).
export async function saveProfile(formData: FormData) {
  const session = await requireCustomer();
  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) redirect(`${PATH}?hata=ad`);
  const phone = normalizeTrMobile(String(formData.get("phone") ?? ""));
  if (!phone) redirect(`${PATH}?hata=telefon`);

  await prisma.customer.update({ where: { id: session.user!.id! }, data: { name, phone } });
  revalidatePath("/hesap", "layout");
  redirect(`${PATH}?kaydedildi=1`);
}
