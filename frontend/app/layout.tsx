import type { Metadata } from "next";
import { Courier_Prime, Archivo } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const courier = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-receipt",
});
const archivo = Archivo({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-ui",
});

export const metadata: Metadata = {
  title: "SplitSafe — On-chain Payment Splitter",
  description: "Register recipients once with basis-point shares. Send ETH and it splits automatically, on-chain, with no intermediary.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${courier.variable} ${archivo.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
