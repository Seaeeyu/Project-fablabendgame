import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ระบบการจัดการอุปกรณ์ในห้องปฏิบัติการ FabLab | คณะวิทยาศาสตร์ฯ มทร.ธัญบุรี",
  description: "The Equipment Management System for FabLab Laboratory RMUTT",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th" className="h-full">
      <body className="min-h-full flex flex-col bg-slate-950 font-sans antialiased text-slate-100">
        {children}
      </body>
    </html>
  );
}
