import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "USMA | Rank Management",
  description: "USMA military roleplay rank management dashboard"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
