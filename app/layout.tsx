import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { Toaster } from "@/components/ui/sonner"; // Changed from "toaster" to "sonner"

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SyncFlow",
  description: "Hierarchical Enterprise Task Management",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthProvider>
          {children}
          {/* Toaster is now the Sonner component */}
          <Toaster /> 
        </AuthProvider>
      </body>
    </html>
  );
}