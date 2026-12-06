import type { Metadata, Viewport } from "next";
import { Inter, Oswald } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const oswald = Oswald({ variable: "--font-oswald", subsets: ["latin"], weight: ["500", "600", "700"] });

const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3333";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "All Fitness Health Club — Train Strong",
  description:
    "All Fitness Health Club: strength floor, cardio zone, supplements, custom diets and personal training. Plans from ₹500/month.",
  openGraph: {
    title: "All Fitness Health Club",
    description: "Strength, cardio, nutrition and coaching. Plans from ₹500/month.",
    images: ["/logo-full.png"],
  },
};

export const viewport: Viewport = { themeColor: "#121418" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${oswald.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
