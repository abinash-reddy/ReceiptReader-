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
  title: "ReceiptRadar AI — Personal Purchase Protection Agent",
  description:
    "Your Personal Purchase Protection Agent. Scan receipts, verify return & warranty deadlines, store records securely, get daily email reminders, and generate policy-grounded claim drafts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#0B1120] text-[#F8FAFC] selection:bg-[#38BDF8]/30 selection:text-[#F8FAFC]">
        {children}
      </body>
    </html>
  );
}
