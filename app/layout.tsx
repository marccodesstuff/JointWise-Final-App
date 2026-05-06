import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import Layout from '../components/Layout';
import FirstVisitModal from '../components/FirstVisitModal';

export const metadata: Metadata = {
  title: "JointWise - Medical Imaging Platform",
  description: "Advanced medical imaging and patient management platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <Providers>
          <Layout>{children}</Layout>
          <FirstVisitModal markdownPath="/modal-content.md" />
        </Providers>
      </body>
    </html>
  );
}
