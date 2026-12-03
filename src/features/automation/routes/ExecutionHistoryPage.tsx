import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { ExternalLink } from 'lucide-react';
import { automationApi } from '@/services/api/automationApi';
import { queryKeys } from '@/services/api/queryClient';
import { formatRelativeTime } from '@/shared/utils/formatTime';
import { useInboxUiStore } from '@/features/smart-inbox/store/useInboxUiStore';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import type { AutomationExecution, ExecutionStatus } from '@/types/smartInbox';

export function ExecutionHistoryPage() {
  const { t } = useTranslation('smartInbox');
  const navigate = useNavigate();
  const { setSelectedConversationId } = useInboxUiStore();

  const [statusFilter, setStatusFilter] = useState<ExecutionStatus | 'all'>('all');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [selectedExecution, setSelectedExecution] = useState<AutomationExecution | null>(null);

  const { data } = useQuery({
    queryKey: queryKeys.automationLogs({ status: statusFilter }),
    queryFn: () => automationApi.getLogs({ status: statusFilter }),
  });

  const rows = useMemo(() => data?.items ?? [], [data]);

  const columns = useMemo<ColumnDef<AutomationExecution>[]>(
    () => [
      {
        accessorKey: 'timestamp',
        header: 'Time',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatRelativeTime(row.original.timestamp)}
          </span>
        ),
      },
      {
        accessorKey: 'accountHandle',
        header: 'Account',
        cell: ({ row }) => <span className="text-xs font-medium">{row.original.accountHandle}</span>,
      },
      {
        accessorKey: 'contactName',
        header: 'Contact',
        cell: ({ row }) => <span className="text-xs">{row.original.contactName}</span>,
      },
      {
        accessorKey: 'ruleName',
        header: 'Rule / Trigger',
        cell: ({ row }) => (
          <div className="text-xs">
            <div className="font-medium">{row.original.ruleName}</div>
            <div className="text-muted-foreground font-mono">{row.original.triggerType}</div>
          </div>
        ),
      },
      {
        accessorKey: 'actionSummary',
        header: 'Action',
        cell: ({ row }) => <span className="text-xs">{row.original.actionSummary}</span>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const st = row.original.status;
          const variant =
            st === 'success'
              ? 'success'
              : st === 'failed'
                ? 'destructive'
                : st === 'pending_approval'
                  ? 'warning'
                  : 'secondary';
          return <Badge variant={variant}>{st}</Badge>;
        },
      },
      {
        accessorKey: 'durationMs',
        header: 'Duration',
        cell: ({ row }) => <span className="text-xs font-mono">{row.original.durationMs}ms</span>,
      },
      {
        id: 'links',
        header: '',
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs"
              onClick={() => setSelectedExecution(row.original)}
            >
              Trace
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              aria-label="Open conversation"
              onClick={() => {
                setSelectedConversationId(row.original.conversationId);
                navigate('/inbox');
              }}
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    [navigate, setSelectedConversationId],
  );

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="h-full overflow-y-auto p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{t('automation.historyTitle')}</h1>
          <p className="text-sm text-muted-foreground">
            Simulated execution audit log and step-by-step trace.
          </p>
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as ExecutionStatus | 'all')}
        >
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="success">Success</SelectItem>
            <SelectItem value="pending_approval">Pending Approval</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
            <SelectItem value="skipped">Skipped</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-xl border bg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th key={h.id} className="px-4 py-3 text-left font-medium">
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="border-b last:border-b-0 hover:bg-muted/20">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-3">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={Boolean(selectedExecution)} onOpenChange={() => setSelectedExecution(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Execution Trace: {selectedExecution?.ruleName}</DialogTitle>
          </DialogHeader>
          {selectedExecution && (
            <div className="space-y-3 text-xs">
              {selectedExecution.errorMessage && (
                <div className="rounded border border-destructive/40 bg-destructive/10 p-2.5 text-destructive">
                  {selectedExecution.errorMessage}
                </div>
              )}
              <div className="space-y-2">
                {selectedExecution.steps.map((step, idx) => (
                  <div key={idx} className="flex items-start justify-between rounded border p-2.5">
                    <div>
                      <div className="font-medium">
                        {idx + 1}. {step.name}
                      </div>
                      <div className="text-muted-foreground">{step.detail}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-muted-foreground">{step.durationMs}ms</span>
                      <Badge
                        variant={
                          step.status === 'completed'
                            ? 'success'
                            : step.status === 'failed'
                              ? 'destructive'
                              : 'secondary'
                        }
                      >
                        {step.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
