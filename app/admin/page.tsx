import type { Metadata } from "next";
import { isAdmin, MIN_PASSWORD_LENGTH, passwordReady } from "@/lib/auth";
import { getLinks, getSettings, storeReady } from "@/lib/store";
import { AdminPanel } from "./admin-panel";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  if (!storeReady || !passwordReady()) {
    return (
      <main className="admin narrow">
        <h1>Finish setup in Vercel</h1>
        <ol className="setup">
          {!passwordReady() && (
            <li>
              Under Settings, Environment Variables, add <code>ADMIN_PASSWORD</code> with at least{" "}
              {MIN_PASSWORD_LENGTH} characters.
            </li>
          )}
          {!storeReady && <li>Under Storage, create an Upstash Redis database and connect it to this project.</li>}
          <li>Redeploy, then open this page again.</li>
        </ol>
      </main>
    );
  }

  if (!(await isAdmin())) {
    return (
      <main className="admin narrow">
        <h1>Admin login</h1>
        <LoginForm />
      </main>
    );
  }

  const [links, settings] = await Promise.all([getLinks(), getSettings()]);
  return <AdminPanel links={links} settings={settings} />;
}
