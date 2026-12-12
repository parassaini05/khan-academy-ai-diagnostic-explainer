import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Diagnostic Answer Explainer",
  description:
    "Interactive practice prototype that diagnoses misconceptions behind incorrect answers and guides learners without immediately revealing the solution.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-surface-page text-ink-primary font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
