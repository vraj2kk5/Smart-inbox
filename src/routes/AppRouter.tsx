import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth } from '@/shared/auth/MockAuthProvider';
import { AppShell } from '@/shared/layout/AppShell';
import { Skeleton } from '@/shared/ui/skeleton';

const InboxWorkspacePage = lazy(() =>
  import('@/features/smart-inbox/routes/InboxWorkspacePage').then((m) => ({
    default: m.InboxWorkspacePage,
  })),
);
const ApprovalsPage = lazy(() =>
  import('@/features/automation/routes/ApprovalsPage').then((m) => ({
    default: m.ApprovalsPage,
  })),
);
const AutomationDashboardPage = lazy(() =>
  import('@/features/automation/routes/AutomationDashboardPage').then((m) => ({
    default: m.AutomationDashboardPage,
  })),
);
const RulesListPage = lazy(() =>
  import('@/features/automation/routes/RulesListPage').then((m) => ({
    default: m.RulesListPage,
  })),
);
const RuleBuilderPage = lazy(() =>
  import('@/features/automation/routes/RuleBuilderPage').then((m) => ({
    default: m.RuleBuilderPage,
  })),
);
const ExecutionHistoryPage = lazy(() =>
  import('@/features/automation/routes/ExecutionHistoryPage').then((m) => ({
    default: m.ExecutionHistoryPage,
  })),
);
const AutomationSettingsPage = lazy(() =>
  import('@/features/automation/routes/AutomationSettingsPage').then((m) => ({
    default: m.AutomationSettingsPage,
  })),
);
const KnowledgeBasePage = lazy(() =>
  import('@/features/knowledge-base/routes/KnowledgeBasePage').then((m) => ({
    default: m.KnowledgeBasePage,
  })),
);

function RouteFallback() {
  return (
    <div className="p-6 space-y-4">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function AppRouter({ pendingApprovalsCount = 0 }: { pendingApprovalsCount?: number }) {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/inbox" replace />} />
      <Route
        path="/inbox"
        element={
          <RequireAuth>
            <AppShell pendingApprovalsCount={pendingApprovalsCount} />
          </RequireAuth>
        }
      >
        <Route
          index
          element={
            <Suspense fallback={<RouteFallback />}>
              <InboxWorkspacePage />
            </Suspense>
          }
        />
        <Route
          path="approvals"
          element={
            <Suspense fallback={<RouteFallback />}>
              <ApprovalsPage />
            </Suspense>
          }
        />
        <Route
          path="automation"
          element={
            <Suspense fallback={<RouteFallback />}>
              <AutomationDashboardPage />
            </Suspense>
          }
        />
        <Route
          path="automation/rules"
          element={
            <Suspense fallback={<RouteFallback />}>
              <RulesListPage />
            </Suspense>
          }
        />
        <Route
          path="automation/rules/new"
          element={
            <Suspense fallback={<RouteFallback />}>
              <RuleBuilderPage />
            </Suspense>
          }
        />
        <Route
          path="automation/rules/:ruleId"
          element={
            <Suspense fallback={<RouteFallback />}>
              <RuleBuilderPage />
            </Suspense>
          }
        />
        <Route
          path="automation/history"
          element={
            <Suspense fallback={<RouteFallback />}>
              <ExecutionHistoryPage />
            </Suspense>
          }
        />
        <Route
          path="automation/settings"
          element={
            <Suspense fallback={<RouteFallback />}>
              <AutomationSettingsPage />
            </Suspense>
          }
        />
        <Route
          path="knowledge-base"
          element={
            <Suspense fallback={<RouteFallback />}>
              <KnowledgeBasePage />
            </Suspense>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/inbox" replace />} />
    </Routes>
  );
}
