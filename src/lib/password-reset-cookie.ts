// Sifre sifirlama token'i e-posta linkinden (?token=) bu httpOnly cereze alinir ve
// adres parametresiz hale getirilir (src/proxy.ts) - token iceren sayfa hic
// cizilmez, Clarity/GA4/Meta URL'yi gormez. Prisma'siz ayri dosya: proxy import eder.
export const RESET_COOKIE = "bm_sifre_sifirla";
export const RESET_PATH = "/sifre-sifirla";
export const RESET_COOKIE_MAX_AGE = 60 * 60;
