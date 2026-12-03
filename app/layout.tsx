import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HR Workspace",
  description:
    "Employee sign-up and login portal with a personal profile dashboard.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
