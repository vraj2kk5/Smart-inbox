import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Copy,
  Edit,
  Plus,
  Trash2,
} from 'lucide-react';
import { automationApi } from '@/services/api/automationApi';
import { accountsApi } from '@/services/api/accountsApi';
import { queryKeys } from '@/services/api/queryClient';
import { formatRelativeTime } from '@/shared/utils/formatTime';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Switch } from '@/shared/ui/switch';
import { Skeleton } from '@/shared/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import type { ApiError, AutomationRule } from '@/types/smartInbox';

export function RulesListPage() {
  const { t } = useTranslation('smartInbox');
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [deleteTarget, setDeleteTarget] = useState<AutomationRule | null>(null);
  const [previewEnableTarget, setPreviewEnableTarget] = useState<AutomationRule | null>(null);

  const { data: rules = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: queryKeys.rules,
    queryFn: () => automationApi.listRules(),
  });

  const { data: accounts = [] } = useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => accountsApi.list(),
  });

  const { data: settings } = useQuery({
    queryKey: queryKeys.automationSettings,
    queryFn: () => automationApi.getSettings(),
  });

  const updateSettings = useMutation({
    mutationFn: automationApi.updateSettings,
    onSuccess: (next) => {
      qc.setQueryData(queryKeys.automationSettings, next);
      toast.success(
        next.global.masterEnabled
          ? 'Global automation enabled'
          : 'Global automation turned OFF (all threads Manual)',
      );
    },
  });

  const toggleRule = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      automationApi.updateRule(id, { enabled }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.rules });
      toast.success('Rule status updated');
    },
    onError: (err: ApiError) => toast.error(err.message),
  });

  const deleteRule = useMutation({
    mutationFn: (id: string) => automationApi.deleteRule(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.rules });
      setDeleteTarget(null);
      toast.success('Rule deleted');
    },
  });

  const duplicateRule = useMutation({
    mutationFn: (rule: AutomationRule) =>
      automationApi.createRule({
        name: `${rule.name} (Copy)`,
        description: rule.description,
        platform: rule.platform,
        accountIds: rule.accountIds,
        trigger: rule.trigger,
        conditions: rule.conditions,
        actions: rule.actions,
        priority: rules.length + 1,
        enabled: false,
        isDraft: true,
        requiresApproval: rule.requiresApproval,
        commentToDm: rule.commentToDm,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.rules });
      toast.success('Rule duplicated as draft');
    },
  });

  const reorderRules = useMutation({
    mutationFn: (orderedIds: string[]) => automationApi.reorderRules(orderedIds),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.rules });
    },
  });

  const movePriority = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= rules.length) return;
    const ids = rules.map((r) => r.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(targetIdx, 0, moved);
    reorderRules.mutate(ids);
  };

  const columns = useMemo<ColumnDef<AutomationRule>[]>(
    () => [
      {
        accessorKey: 'priority',
        header: 'Priority',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <span className="w-6 text-xs font-mono text-muted-foreground">
              #{row.original.priority}
            </span>
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6"
              disabled={row.index === 0}
              onClick={() => movePriority(row.index, -1)}
              aria-label={`Move ${row.original.name} up`}
            >
              <ArrowUp className="h-3 w-3" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6"
              disabled={row.index === rules.length - 1}
              onClick={() => movePriority(row.index, 1)}
              aria-label={`Move ${row.original.name} down`}
            >
              <ArrowDown className="h-3 w-3" />
            </Button>
          </div>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Rule',
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 font-medium text-sm">
              <span>{row.original.name}</span>
              {row.original.isDraft && <Badge variant="outline">Draft</Badge>}
              {row.original.requiresApproval && <Badge variant="warning">Approval</Badge>}
            </div>
            {row.original.description && (
              <p className="text-xs text-muted-foreground line-clamp-1">
                {row.original.description}
              </p>
            )}
          </div>
        ),
      },
      {
        id: 'accounts',
        header: 'Accounts',
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.accountIds.map((aid) => {
              const acc = accounts.find((a) => a.id === aid);
              return (
                <Badge key={aid} variant="secondary" className="text-[10px]">
                  {acc?.handle ?? aid}
                </Badge>
              );
            })}
          </div>
        ),
      },
      {
        accessorKey: 'trigger',
        header: 'Trigger',
        cell: ({ row }) => (
          <Badge variant="outline" className="text-xs font-mono">
            {row.original.trigger}
          </Badge>
        ),
      },
      {
        accessorKey: 'runCount',
        header: 'Runs',
        cell: ({ row }) => (
          <div className="text-xs">
            <div className="font-medium">{row.original.runCount}</div>
            <div className="text-muted-foreground">
              {row.original.lastTriggeredAt
                ? formatRelativeTime(row.original.lastTriggeredAt)
                : 'Never'}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'enabled',
        header: 'Status',
        cell: ({ row }) => (
          <Switch
            checked={row.original.enabled}
            onCheckedChange={(checked) => {
              if (checked) {
                setPreviewEnableTarget(row.original);
              } else {
                toggleRule.mutate({ id: row.original.id, enabled: false });
              }
            }}
            aria-label={`Toggle ${row.original.name}`}
          />
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Button
              size="icon"
              variant="ghost"
              onClick={() => navigate(`/inbox/automation/rules/${row.original.id}`)}
              aria-label={`Edit ${row.original.name}`}
            >
              <Edit className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => duplicateRule.mutate(row.original)}
              aria-label={`Duplicate ${row.original.name}`}
            >
              <Copy className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="text-destructive"
              onClick={() => setDeleteTarget(row.original)}
              aria-label={`Delete ${row.original.name}`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ],
    [accounts, duplicateRule, navigate, rules.length, toggleRule],
  );

  const table = useReactTable({
    data: rules,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{t('automation.rulesTitle')}</h1>
          <p className="text-sm text-muted-foreground">
            Lower priority number evaluates first (first match wins).
          </p>
        </div>
        <div className="flex items-center gap-3">
          {settings && (
            <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5">
              <span className="text-xs font-medium">{t('automation.masterSwitch')}</span>
              <Switch
                checked={settings.global.masterEnabled}
                onCheckedChange={(checked) =>
                  updateSettings.mutate({
                    ...settings,
                    global: { ...settings.global, masterEnabled: checked },
                  })
                }
                aria-label={t('automation.masterSwitch')}
              />
            </div>
          )}
          <Button asChild data-testid="new-rule-btn">
            <Link to="/inbox/automation/rules/new">
              <Plus className="h-4 w-4" />
              <span>{t('automation.newRule')}</span>
            </Link>
          </Button>
        </div>
      </div>

      {settings && !settings.global.masterEnabled && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{t('automation.masterSwitchOffNotice')}</span>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-lg border p-6 text-center space-y-2">
          <p className="text-sm text-destructive">{(error as unknown as ApiError)?.message}</p>
          <Button variant="outline" onClick={() => void refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : rules.length === 0 ? (
        <div className="rounded-lg border p-10 text-center space-y-3">
          <p className="text-sm text-muted-foreground">No automation rules configured yet.</p>
          <Button asChild>
            <Link to="/inbox/automation/rules/new">Create your first rule</Link>
          </Button>
        </div>
      ) : (
        <div className="rounded-xl border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => (
                    <th key={header.id} className="px-4 py-3 text-left font-medium">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="border-b last:border-b-0 hover:bg-muted/20">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 align-middle">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete confirmation */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete rule "{deleteTarget?.name}"?</DialogTitle>
            <DialogDescription>
              This permanently removes the rule and stops it from matching future messages.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteTarget && deleteRule.mutate(deleteTarget.id)}
            >
              {t('common.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview before enabling */}
      <Dialog
        open={Boolean(previewEnableTarget)}
        onOpenChange={() => setPreviewEnableTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Preview before enabling</DialogTitle>
            <DialogDescription>
              Confirm this rule behavior before activating it for live/simulated traffic.
            </DialogDescription>
          </DialogHeader>
          {previewEnableTarget && (
            <div className="rounded-md border bg-muted/40 p-3 text-xs space-y-1.5">
              <div>
                <strong>Rule:</strong> {previewEnableTarget.name} (Priority #{previewEnableTarget.priority})
              </div>
              <div>
                <strong>Trigger:</strong> {previewEnableTarget.trigger}
              </div>
              <div>
                <strong>Approval required:</strong>{' '}
                {previewEnableTarget.requiresApproval ? 'Yes (queued for human)' : 'No (auto-send)'}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviewEnableTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() => {
                if (!previewEnableTarget) return;
                toggleRule.mutate({ id: previewEnableTarget.id, enabled: true });
                setPreviewEnableTarget(null);
              }}
            >
              Enable Rule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
