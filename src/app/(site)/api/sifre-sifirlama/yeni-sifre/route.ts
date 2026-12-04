import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { passwordSchema } from "@/lib/password-rules";
import { resetPassword } from "@/lib/password-reset";
import { RESET_COOKIE } from "@/lib/password-reset-cookie";

const schema = z.object({ password: passwordSchema });

// Token istek govdesinde degil, proxy'nin yazdigi httpOnly cerezde (password-reset-cookie.ts).
export async function POST(req: NextRequest) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Şifre kurallara uymuyor." }, { status: 400 });
  }
  const token = req.cookies.get(RESET_COOKIE)?.value ?? "";
  const result = await resetPassword(token, parsed.data.password);

  const response =
    result === "ok"
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "invalid" }, { status: 410 });
  if (result === "ok") response.cookies.delete(RESET_COOKIE);
  return response;
}
