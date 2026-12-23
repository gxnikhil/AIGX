import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "AIGX Job Copilot",
  description: "Minimal high-contrast AI job application copilot",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  async function signIn() {
    "use server";
    const sb = await createClient();
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const proto = h.get("x-forwarded-proto") ?? "http";
    const origin = h.get("origin") ?? `${proto}://${host}`;
    const { data } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${origin}/auth/callback` },
    });
    if (data.url) {
      redirect(data.url);
    }
  }

  async function signOut() {
    "use server";
    const sb = await createClient();
    await sb.auth.signOut();
    redirect("/");
  }

  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-black antialiased selection:bg-black selection:text-white">
        <header className="no-print border-b border-neutral-200 bg-white">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-6">
              <Link
                href="/"
                className="text-sm font-bold tracking-widest uppercase"
              >
                AIGX
              </Link>
              <nav className="flex items-center gap-4 text-sm text-neutral-600">
                <Link href="/" className="hover:text-black">
                  Dashboard
                </Link>
                <Link href="/discover" className="hover:text-black">
                  Discover
                </Link>
                <Link href="/jobs/new" className="hover:text-black">
                  New Job
                </Link>
                <Link href="/profile" className="hover:text-black">
                  Profile
                </Link>
              </nav>
            </div>

            <div className="flex items-center gap-3">
              {user ? (
                <>
                  <span className="hidden text-xs text-neutral-500 sm:inline">
                    {user.email}
                  </span>
                  <form action={signOut}>
                    <button
                      type="submit"
                      className="rounded-sm border border-neutral-200 px-3 py-1.5 text-xs font-medium text-black hover:bg-neutral-100"
                    >
                      Sign Out
                    </button>
                  </form>
                </>
              ) : (
                <form action={signIn}>
                  <button
                    type="submit"
                    className="rounded-sm border border-black bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
                  >
                    Sign In
                  </button>
                </form>
              )}
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
      </body>
    </html>
  );
}
