import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VinFast AI — Assistant & Cost Dashboard',
  description: 'Multi-model chatbot (Qwen/Claude/GPT/Gemini) + cost tracking',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
