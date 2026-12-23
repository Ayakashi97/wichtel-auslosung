import type { Metadata, Viewport } from 'next';
import { Tooltip } from '@/components/ui/tooltip';
import './globals.css';

export const metadata: Metadata = {
  title: 'Wichtel-Auslosung',
  robots: { index: false, follow: false },
};

// Alles hängt von DB/Session ab – nichts statisch vorrendern (der Build hat kein /data).
export const dynamic = 'force-dynamic';

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>
        {children}
        <Tooltip />
      </body>
    </html>
  );
}
