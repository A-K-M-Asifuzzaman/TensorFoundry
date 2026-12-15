import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SITE_NAME } from "../site";

export const metadata: Metadata = { title: SITE_NAME };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
