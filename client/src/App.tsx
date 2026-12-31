// 🖥️ レシピ編集画面
// 状態と操作は app-view、表示は app-sections 配下のパネルが担う。
// ここでは画面全体の骨組みだけを組み立てる。

import { useAppView } from "./app-view";
import { HeaderSection } from "./app-sections/header";
import { WorkspaceSection } from "./app-sections/workspace";
import { RunHistorySection } from "./app-sections/run-history";
import { JobHistorySection } from "./app-sections/job-history";
import { SavedRecipesSection } from "./app-sections/saved-recipes";
import { VersionHistorySection } from "./app-sections/version-history";
import { WebhookTriggersSection } from "./app-sections/webhook-triggers";
import { SchedulesSection } from "./app-sections/schedules";
import { ApiKeysSection } from "./app-sections/api-keys";
import { SessionsSection } from "./app-sections/sessions";
import { MembersSection } from "./app-sections/members";
import { InvitationsSection } from "./app-sections/invitations";
import { BackupUsageSection } from "./app-sections/backup-usage";
import { AuditLogSection } from "./app-sections/audit-log";
import { MarketplaceSection } from "./app-sections/marketplace";

export default function App() {
  const view = useAppView();
  const { t } = view;
  return (
    <div className="shell">
      <HeaderSection view={view} />
      <main id="main-content" tabIndex={-1}>
        <WorkspaceSection view={view} />
        <RunHistorySection view={view} />
        <JobHistorySection view={view} />
        <SavedRecipesSection view={view} />
        <VersionHistorySection view={view} />
        <WebhookTriggersSection view={view} />
        <SchedulesSection view={view} />
        <ApiKeysSection view={view} />
        <SessionsSection view={view} />
        <MembersSection view={view} />
        <InvitationsSection view={view} />
        <BackupUsageSection view={view} />
        <AuditLogSection view={view} />
        <MarketplaceSection view={view} />
      </main>
      <footer>
        {t("独立動作：Node.js + Express + Vite React ／ モジュールを追加してレシピを組み替えられます")}
      </footer>
    </div>
  );
}
