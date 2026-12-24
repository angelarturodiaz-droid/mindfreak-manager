import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { FormValidationGuard } from "@/components/ui/form-validation-guard";
import { EnvironmentBanner, isTestEnvironment } from "@/components/ui/environment-banner";

// TODO (F5+): mover a companies.platform_name vía Settings (sección 26 del prompt maestro).
export const metadata: Metadata = {
  title: isTestEnvironment() ? "[PRUEBAS] Mindfreak Manager" : "Mindfreak Manager",
  description: "Plataforma de gestión para Mindfreak Events",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-brand-background text-brand-text font-sans">
        <EnvironmentBanner />
        {children}
        <Toaster />
        <FormValidationGuard />
      </body>
    </html>
  );
}
