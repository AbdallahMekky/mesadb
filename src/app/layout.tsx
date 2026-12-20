import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'MESA Supplier Desk', template: '%s · MESA Supplier Desk' },
  description: 'Supplier directory, compliance, feedback, task tracking and quotations for MESA operations.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#f2f2f7' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const savedTheme = (await cookies()).get('mesa-theme')?.value;
  const theme = savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : undefined;
  return (
    <html lang="en" data-theme={theme}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
