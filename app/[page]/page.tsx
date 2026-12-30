import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminPath, isAdmin, MIN_PASSWORD_LENGTH, passwordReady } from "@/lib/auth";
import { getLinks, getSettings, storeReady } from "@/lib/store";
import { AdminPanel } from "./admin-panel";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ page: string }> };

// Every address that isn't another page ends up here. Only the secret one is the admin page;
// all others, /admin included, are "not found". Until the secret is set, /admin explains how.
async function isAdminPage({ params }: Props) {
  return (await params).page === (adminPath() ?? "admin");
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  if (!(await isAdminPage(props))) return {};
  return { title: "Admin", robots: { index: false, follow: false }, referrer: "same-origin" };
}

export default async function AdminPage(props: Props) {
  if (!(await isAdminPage(props))) notFound();

  if (!storeReady || !passwordReady() || !adminPath()) {
    return (
      <main className="panel narrow">
        <h1>Finish setup in Vercel</h1>
        <ol className="setup">
          {!passwordReady() && (
            <li>
              Under Settings, Environment Variables, add <code>ADMIN_PASSWORD</code> with at least{" "}
              {MIN_PASSWORD_LENGTH} characters.
            </li>
          )}
          {!adminPath() && (
            <li>
              Under Settings, Environment Variables, add <code>ADMIN_PATH</code>: the secret address of this page. Use at
              least 8 letters, numbers or dashes that nobody would guess, without the word “admin”.
            </li>
          )}
          {!storeReady && (
            <li>Under Storage, create an Upstash Redis database on the Free plan and connect it to this project.</li>
          )}
          <li>Redeploy, then open your site’s address followed by / and your secret address.</li>
        </ol>
      </main>
    );
  }

  if (!(await isAdmin())) {
    return (
      <main className="panel narrow">
        <h1>Admin login</h1>
        <LoginForm />
      </main>
    );
  }

  const [links, settings] = await Promise.all([getLinks(), getSettings()]);
  return <AdminPanel links={links} settings={settings} />;
}
