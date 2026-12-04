import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import { requestIp } from "@/lib/meta/capi";
import { normalizeEmail, recordResetRequest, sendPasswordReset } from "@/lib/password-reset";

const schema = z.object({ email: z.string().trim().max(254).email() });

// Kayitli/kayitsiz her e-postaya ayni yanit. Hesap arama, token ve e-posta
// yanittan sonra (after) calisir: yanit suresinden de kayit durumu anlasilmaz.
export async function POST(req: NextRequest) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Geçerli bir e-posta adresi yaz." }, { status: 400 });
  }
  const email = normalizeEmail(parsed.data.email);

  if ((await recordResetRequest(email, requestIp(req.headers))) === "limited") {
    return NextResponse.json({ error: "Kısa sürede çok fazla istek gönderildi. 15 dakika sonra tekrar dene." }, { status: 429 });
  }

  after(() => sendPasswordReset(email).catch((e) => console.error("Şifre sıfırlama e-postası hazırlanamadı:", e)));
  return NextResponse.json({ ok: true });
}
