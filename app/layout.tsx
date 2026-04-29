import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SportsHub — All your kids' schedules in one place",
  description: "Unified dashboard for GameChanger and Crossbar",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
