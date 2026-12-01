import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { Shell } from "@/components/shell";

export const metadata: Metadata = { title: "GestãoCore BI", description: "Gestão de estoque, precificação, conciliação fiscal e inteligência estratégica" };

const themeScript = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="antialiased">
        <Suspense><Shell>{children}</Shell></Suspense>
      </body>
    </html>
  );
}
