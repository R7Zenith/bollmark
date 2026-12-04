import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { customerAuthOptions } from "@/lib/customer-auth";
import { passwordSchema } from "@/lib/password-rules";
import { changePassword } from "@/lib/password-reset";

const schema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: passwordSchema });

const MESSAGES = {
  "wrong-current": "Mevcut şifren hatalı. Tekrar dene ya da çıkış yapıp “Şifremi Unuttum” ile sıfırla.",
  same: "Yeni şifren mevcut şifrenle aynı olamaz."
} as const;

export async function POST(req: NextRequest) {
  const session = await getServerSession(customerAuthOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Oturumun kapanmış. Tekrar giriş yap." }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Yeni şifren kurallara uymuyor." }, { status: 400 });

  const result = await changePassword(session.user.id, parsed.data.currentPassword, parsed.data.newPassword);
  if (result !== "ok") return NextResponse.json({ error: MESSAGES[result] }, { status: 400 });
  return NextResponse.json({ ok: true });
}
