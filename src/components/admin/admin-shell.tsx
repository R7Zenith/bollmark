"use client";

import { useState } from "react";
import { Sidebar } from "@/components/admin/sidebar";
import { Topbar } from "@/components/admin/topbar";
import { YilsonuAdminTemaUygula } from "@/components/admin/yilsonu-admin-tema";

export function AdminShell({
  role,
  unreadMessages,
  newOrders,
  attentionOrders,
  openReturns,
  children
}: {
  role?: string;
  unreadMessages?: number;
  newOrders?: number;
  attentionOrders?: number;
  openReturns?: number;
  children: React.ReactNode;
}) {
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-admin-bg">
      <YilsonuAdminTemaUygula />
      <Sidebar role={role} unreadMessages={unreadMessages} newOrders={newOrders} attentionOrders={attentionOrders} openReturns={openReturns} isMobileOpen={isMobileNavOpen} onClose={() => setIsMobileNavOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenuClick={() => setIsMobileNavOpen((v) => !v)} />
        <main className="flex-1 px-4 py-4 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
