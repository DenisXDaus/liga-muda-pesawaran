import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Liga Muda Pesawaran",
  description:
    "Informasi kompetisi sepak bola usia muda di Pesawaran: kompetisi, klub, klasemen, jadwal, dan hasil resmi.",
  openGraph: {
    title: "Liga Muda Pesawaran",
    description:
      "Ikuti kompetisi, klub, jadwal, dan hasil resmi sepak bola usia muda di Pesawaran.",
    locale: "id_ID",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
