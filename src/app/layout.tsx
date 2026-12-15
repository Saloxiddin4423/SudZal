import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Sud zallari | Band qilish tizimi", description: "Sud zallarini elektron band qilish platformasi" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="uz"><body>{children}</body></html>; }
