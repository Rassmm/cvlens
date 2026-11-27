import type { Metadata, Viewport } from "next";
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "CVLens — Hibrit ATS Analizi, CV Düzenleyici ve Mülakat Simülatörü",
    template: "%s",
  },
  description:
    "PDF özgeçmişinizi iş ilanıyla %40 deterministik kurallar ve %60 Gemini Structured Output ile kıyaslayan; ilana özel CV uyarlama, kanıt odaklı ön yazı ve teknik mülakat simülasyonu sunan Full-Stack Applied AI platformu.",
  keywords: [
    "CVLens",
    "ATS",
    "CV Analizi",
    "Resume Tailor",
    "Cover Letter Generator",
    "Interview Simulator",
    "Next.js",
    "Gemini AI",
    "Supabase",
  ],
  openGraph: {
    title: "CVLens — AI Kariyer & ATS Platformu",
    description:
      "Hibrit ATS skorlama (%40 Kural + %60 Gemini), sıfır halüsinasyonlu CV düzenleyici, ön yazı stüdyosu ve canlı teknik mülakat simülatörü.",
    type: "website",
    locale: "tr_TR",
  },
  twitter: {
    card: "summary_large_image",
    title: "CVLens — AI Kariyer & ATS Platformu",
    description:
      "Hibrit ATS skorlama (%40 Kural + %60 Gemini), ilana göre CV uyarlama ve canlı teknik mülakat simülasyonu.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="tr"
      className={`${geistSans.variable} ${geistMono.variable} h-full overflow-x-clip antialiased`}
    >
      <body className="min-h-full overflow-x-clip flex flex-col">{children}</body>
    </html>
  );
}
