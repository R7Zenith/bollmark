import { MUTED, button, escapeHtml, heading, paragraph, renderEmail, whatsappUrl, type RenderedEmail } from "./layout";
import { STORE_INFO } from "@/lib/store-info";

// Sifre sifirlama e-postalari (docs/planlar/SIFRE_SIFIRLAMA_PLANI.md). Gorunum
// dogrulama e-postasiyla (verification-emails.ts) ayni.

function iconCircle(icon: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px"><tr><td align="center"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="64" height="64" align="center" valign="middle" style="width:64px;height:64px;border-radius:999px;background:#faf8f6;font-size:28px;line-height:64px">${icon}</td></tr></table></td></tr></table>`;
}

function smallNote(html: string): string {
  return `<p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:${MUTED};text-align:center">${html}</p>`;
}

export function passwordResetEmail(c: { siteUrl: string; firstName: string; resetUrl: string; tokenMinutes: number }): RenderedEmail {
  const validity = `Bağlantı ${c.tokenMinutes / 60} saat geçerlidir ve yalnız bir kez kullanılabilir.`;
  const ignore = "Bu isteği sen yapmadıysan bu e-postayı dikkate alma, şifren değişmez.";
  return renderEmail({
    siteUrl: c.siteUrl,
    subject: "Bollmark: şifreni sıfırla",
    preheader: "Yeni şifreni belirlemek için bağlantı içeride.",
    footer: "transactional",
    blocks: [
      iconCircle("🔑"),
      heading("Şifreni sıfırla", "center"),
      paragraph(
        `Merhaba ${escapeHtml(c.firstName)}, hesabın için şifre sıfırlama isteği aldık. Yeni şifreni belirlemek için aşağıdaki butona tıkla.`,
        { align: "center", margin: "0 0 26px" }
      ),
      button("Yeni şifre belirle", c.resetUrl),
      smallNote(`${validity} ${ignore}`)
    ],
    textLines: [`Merhaba ${c.firstName}, hesabın için şifre sıfırlama isteği aldık. Yeni şifreni belirlemek için:`, c.resetUrl, validity, ignore]
  });
}

export function passwordChangedEmail(c: { siteUrl: string; firstName: string }): RenderedEmail {
  const phone = STORE_INFO.phone;
  const wa = whatsappUrl();
  const warn = "Bu işlemi sen yapmadıysan hemen bize WhatsApp'tan ulaş";
  return renderEmail({
    siteUrl: c.siteUrl,
    subject: "Bollmark: şifren değiştirildi",
    preheader: "Hesabının şifresi az önce değiştirildi.",
    footer: "transactional",
    blocks: [
      iconCircle("🔒"),
      heading("Şifren değiştirildi", "center"),
      paragraph(
        `Merhaba ${escapeHtml(c.firstName)}, Bollmark hesabının şifresi az önce değiştirildi. Güvenliğin için tüm cihazlardaki oturumların kapatıldı.`,
        { align: "center", margin: "0 0 20px" }
      ),
      paragraph(`<strong>${warn}${phone ? `: ${escapeHtml(phone)}` : "."}</strong>`, { align: "center", margin: "0 0 26px" }),
      ...(wa ? [button("WhatsApp'tan yaz", wa)] : [])
    ],
    textLines: [
      `Merhaba ${c.firstName}, Bollmark hesabının şifresi az önce değiştirildi. Güvenliğin için tüm cihazlardaki oturumların kapatıldı.`,
      `${warn}${phone ? `: ${phone}` : "."}`,
      ...(wa ? [wa] : [])
    ]
  });
}
