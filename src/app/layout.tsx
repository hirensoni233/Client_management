import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/shared/toast-provider";

export const metadata: Metadata = {
  title: "CA Firm Client Management",
  description: "Secure multi-user workflow, vault, and ITR operations for CA firms.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
