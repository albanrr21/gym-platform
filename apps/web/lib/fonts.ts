import { Faster_One, Geist, Geist_Mono } from "next/font/google";

// next/font downloads these at build time, so the app serves them itself.
export const geist = Geist({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist",
});

// Only the rest timer uses this one, so it is not preloaded.
export const geistMono = Geist_Mono({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-geist-mono",
});

export const fasterOne = Faster_One({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-faster-one",
});
