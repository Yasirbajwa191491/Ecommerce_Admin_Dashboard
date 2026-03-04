import { type Metadata } from "next";
import { Geist } from "next/font/google";
import { UpdateNotification } from "~/components/features/shared/update-notification";
import { AuthProvider } from "~/components/providers/auth-provider";
import { IntercomProvider } from "~/components/providers/intercom-provider";
import { PostHogProvider } from "~/components/providers/posthog-provider";
import { QueryProvider } from "~/components/providers/query-provider";
import { Toaster } from "~/components/ui/sonner";
import "~/styles/globals.css";

export const metadata: Metadata = {
  title: "Savari",
  description: "The Ecosystem for the Coach Industry",
};

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
});

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${geist.variable}`}>
      <body>
        <PostHogProvider>
          <QueryProvider>
            <AuthProvider>
              <IntercomProvider>
                {children}
                <UpdateNotification />
                <Toaster />
              </IntercomProvider>
            </AuthProvider>
          </QueryProvider>
        </PostHogProvider>
      </body>
    </html>
  );
}
