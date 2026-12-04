import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requestIp } from "@/lib/meta/capi";
import { DEVICE_COOKIE, DEVICE_COOKIE_OPTIONS, recordDevice, resolveDeviceId } from "@/lib/kalp-topla/devices";
import { getClientIpInfo } from "@/lib/client-ip";

// Admin girisinden (auth.ts) tamamen ayri bir NextAuth ornegi - musteri
// oturum cerezi farkli isimde tutulur (musteri-oturum-token), aksi halde
// ayni tarayicida admin ve musteri oturumlari birbirini gecersiz kilabilirdi.
export const customerAuthOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/hesap/giris"
  },
  cookies: {
    sessionToken: {
      name: "musteri-oturum-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production"
      }
    }
  },
  providers: [
    CredentialsProvider({
      name: "Müşteri Girişi",
      credentials: {
        email: { label: "E-posta", type: "email" },
        password: { label: "Şifre", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const customer = await prisma.customer.findUnique({
          where: { email: credentials.email.trim().toLowerCase() }
        });
        if (!customer) return null;

        const valid = await bcrypt.compare(credentials.password, customer.passwordHash);
        if (!valid) return null;

        // Kalp Topla (Y2): giriste cihaz gorulmesi - davet edenin cihazi da
        // eslesebilsin diye. authorize NextAuth route handler'inda calistigi
        // icin cerez burada yazilabilir.
        const cookieStore = await cookies();
        const { deviceId, isNew } = resolveDeviceId(cookieStore.get(DEVICE_COOKIE)?.value);
        if (isNew) cookieStore.set(DEVICE_COOKIE, deviceId, DEVICE_COOKIE_OPTIONS);
        const requestHeaders = await headers();
        await recordDevice({
          customerId: customer.id,
          deviceId,
          ip: requestIp(requestHeaders),
          ipInfo: await getClientIpInfo(requestHeaders),
          event: "LOGIN"
        });

        return { id: customer.id, name: customer.name, email: customer.email, pwdAt: customer.passwordChangedAt?.getTime() ?? 0 };
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.pwdAt = user.pwdAt ?? 0;
        return token;
      }
      // Sifre degisince (sifre sifirlama) tum oturumlar kapanir: girisdeki deger
      // DB'dekiyle ayni degilse hata atilir, NextAuth oturumu bos sayar ve cerezi
      // temizler. Bu tarihten once acilmis oturumlarda pwdAt yok = 0.
      if (token.sub) {
        const customer = await prisma.customer.findUnique({ where: { id: token.sub }, select: { passwordChangedAt: true, name: true } });
        if (!customer || (customer.passwordChangedAt?.getTime() ?? 0) !== (token.pwdAt ?? 0)) {
          throw new Error("Müşteri oturumu geçersiz (şifre değişmiş ya da hesap yok).");
        }
        // Hesap Bilgilerim'de ad degisirse basliktaki ad yeniden giris beklemeden guncellenir.
        token.name = customer.name;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.name = token.name;
      }
      return session;
    }
  }
};
