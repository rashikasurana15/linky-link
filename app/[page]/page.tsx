import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isAdmin, isAdminPath, MIN_PASSWORD_LENGTH, passwordReady } from "@/lib/auth";
import { arrange } from "@/lib/links";
import { PERIODS } from "@/lib/stats";
import { getLinks, getOrder, getSettings, storeReady } from "@/lib/store";
import { AdminPanel } from "./admin-panel";
import { LoginForm } from "./login-form";
import { PanelHeader } from "./panel-header";
import { Visitors } from "./visitors";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ page: string }>;
  searchParams: Promise<{ show?: string | string[]; days?: string | string[] }>;
};

// Every address that isn't another page ends up here. Only the admin address opens; all others are "not found".
async function isAdminPage({ params }: Props) {
  return isAdminPath((await params).page);
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  if (!(await isAdminPage(props))) return {};
  return { title: "Admin", robots: { index: false, follow: false }, referrer: "same-origin" };
}

export default async function AdminPage(props: Props) {
  if (!(await isAdminPage(props))) notFound();

  if (!storeReady || !passwordReady()) {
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
          {!storeReady && (
            <li>Under Storage, create an Upstash Redis database on the Free plan and connect it to this project.</li>
          )}
          <li>Redeploy, then open this page again.</li>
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

  const { show, days } = await props.searchParams;
  if (show === "visitors") {
    return (
      <main className="panel">
        <PanelHeader current="visitors" />
        <Visitors days={PERIODS.find((period) => String(period.days) === days)?.days ?? 7} />
      </main>
    );
  }

  const [links, order, settings] = await Promise.all([getLinks(), getOrder(), getSettings()]);
  return <AdminPanel {...arrange(links, order)} settings={settings} />;
}
