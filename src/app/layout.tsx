import type { Metadata } from "next";
import { Cinzel_Decorative, IM_Fell_English, Pinyon_Script } from "next/font/google";
import "lenis/dist/lenis.css";
import "./globals.css";
import SmoothScroll from "@/components/SmoothScroll";

const display = Cinzel_Decorative({
  variable: "--font-cinzel",
  weight: ["400", "700"],
  subsets: ["latin"],
});

const body = IM_Fell_English({
  variable: "--font-fell",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
});

// Quill handwriting, for names written in the Book of Admittance.
const quill = Pinyon_Script({
  variable: "--font-quill",
  weight: "400",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "A Letter by Owl",
  description: "Something for you.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${quill.variable} h-full antialiased`}>
      <body className="min-h-full">
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}
