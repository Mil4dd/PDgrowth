import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/vazirmatn";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "PDgrowth | همراه مسیر درمان", template: "%s | PDgrowth" },
  description: "سامانه ارتباط والدین، پزشکان و تیم پشتیبانی PDgrowth",
  applicationName: "PDgrowth",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f6faf7",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="fa" dir="rtl"><body>{children}</body></html>;
}
