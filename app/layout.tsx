import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Feed Me — Find a meal in what you have",
  description: "Turn the ingredients in your kitchen into a practical meal idea.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
