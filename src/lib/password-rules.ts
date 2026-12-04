import { z } from "zod";

// Musteri sifre kurali - tek kaynak. Kayit (api/musteri-kayit, giris sayfasi
// kayit formu) ve sifre sifirlama ayni kurali buradan kullanir.
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_RULE_TEXT = `en az ${PASSWORD_MIN_LENGTH} karakter`;
export const passwordSchema = z.string().min(PASSWORD_MIN_LENGTH);
