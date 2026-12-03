import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Clock, Edit3, X } from 'lucide-react';
import { approvalsApi } from '@/services/api/approvalsApi';
import { mockAgents } from '@/services/mock/mockDb';
import { queryKeys } from '@/services/api/queryClient';
import { formatRemainingTime, formatRelativeTime } from '@/shared/utils/formatTime';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Checkbox } from '@/shared/ui/checkbox';
import { Textarea } from '@/shared/ui/textarea';
import { Input } from '@/shared/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import type { ApiError, ApprovalRequest, ApprovalStatus } from '@/types/smartInbox';

export function ApprovalsPage() {
  const { t } = useTranslation('smartInbox');
  const qc = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | 'all'>('pending');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeApproval, setActiveApproval] = useState<ApprovalRequest | null>(null);
  const [editText, setEditText] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  const { data: approvals = [], isLoading } = useQuery({
    queryKey: queryKeys.approvals(statusFilter),
    queryFn: () => approvalsApi.list(statusFilter),
  });

  const decideMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      editedReply,
      reason,
    }: {
      id: string;
      decision: 'approved' | 'edited_approved' | 'rejected';
      editedReply?: string;
      reason?: string;
    }) => approvalsApi.decide(id, { decision, editedReply, rejectionReason: reason }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['approvals'] });
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      setActiveApproval(null);
      setRejectReason('');
      toast.success('Approval decision recorded');
    },
    onError: (err: ApiError) => toast.error(err.message),
  });

  const reassignMutation = useMutation({
    mutationFn: ({ id, assigneeId }: { id: string; assigneeId: string | null }) =>
      approvalsApi.reassign(id, assigneeId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['approvals'] });
      toast.success('Approval reassigned');
    },
  });

  const handleBulkApprove = async () => {
    for (const id of selectedIds) {
      await decideMutation.mutateAsync({ id, decision: 'approved' });
    }
    setSelectedIds([]);
  };

  const openDrawer = (item: ApprovalRequest) => {
    setActiveApproval(item);
    setEditText(item.proposedReply);
    setRejectReason('');
  };

  return (
    <div className="h-full overflow-y-auto p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{t('approvals.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('approvals.subtitle')}</p>
        </div>
        {selectedIds.length > 0 && (
          <Button onClick={() => void handleBulkApprove()} data-testid="bulk-approve-btn">
            <Check className="h-4 w-4" />
            <span>
              {t('approvals.bulkApprove')} ({selectedIds.length})
            </span>
          </Button>
        )}
      </div>

      <Tabs
        value={statusFilter}
        onValueChange={(v) => {
          setStatusFilter(v as ApprovalStatus | 'all');
          setSelectedIds([]);
        }}
      >
        <TabsList>
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="approved">Approved</TabsTrigger>
          <TabsTrigger value="edited_approved">Edited &amp; Approved</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">{t('common.loading')}</div>
      ) : approvals.length === 0 ? (
        <div className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">
          {t('approvals.empty')}
        </div>
      ) : (
        <div className="space-y-3">
          {approvals.map((item) => {
            const isExpired =
              item.status === 'expired' || new Date(item.expiresAt).getTime() <= Date.now();
            return (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-xl border bg-card p-4 md:flex-row md:items-start md:justify-between"
                data-testid={`approval-card-${item.id}`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {item.status === 'pending' && !isExpired && (
                    <Checkbox
                      checked={selectedIds.includes(item.id)}
                      onCheckedChange={(checked) =>
                        setSelectedIds((prev) =>
                          checked ? [...prev, item.id] : prev.filter((i) => i !== item.id),
                        )
                      }
                      aria-label={`Select approval for ${item.contact.displayName}`}
                    />
                  )}
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm">{item.contact.displayName}</span>
                      <span className="text-xs text-muted-foreground">{item.contact.handle}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {item.accountHandle}
                      </Badge>
                      <Badge variant={item.source === 'ai' ? 'info' : 'purple'} className="text-[10px]">
                        {item.source === 'ai' ? 'AI-generated' : item.ruleName ?? 'Rule'}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px]">
                        Confidence: {Math.round(item.confidence * 100)}% (Simulated)
                      </Badge>
                      {item.status === 'pending' && (
                        <Badge variant={isExpired ? 'destructive' : 'warning'} className="text-[10px] gap-1">
                          <Clock className="h-3 w-3" />
                          {isExpired
                            ? t('approvals.expired')
                            : t('approvals.expiresIn', {
                                time: formatRemainingTime(item.expiresAt),
                              })}
                        </Badge>
                      )}
                    </div>

                    <div className="text-xs text-muted-foreground">
                      <strong>Customer:</strong> "{item.customerMessage}" ·{' '}
                      {formatRelativeTime(item.createdAt)}
                    </div>

                    <div className="rounded-md border bg-muted/40 p-2.5 text-sm">
                      {item.proposedReply}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {item.status === 'pending' && !isExpired ? (
                    <>
                      <Button
                        size="sm"
                        onClick={() =>
                          decideMutation.mutate({ id: item.id, decision: 'approved' })
                        }
                        data-testid={`approve-btn-${item.id}`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{t('approvals.approveAndSend')}</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openDrawer(item)}
                        data-testid={`review-btn-${item.id}`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Review / Edit</span>
                      </Button>
                    </>
                  ) : (
                    <Badge variant="outline" className="capitalize">
                      {item.status.replace('_', ' ')}
                    </Badge>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail / Edit Drawer Dialog */}
      <Dialog open={Boolean(activeApproval)} onOpenChange={() => setActiveApproval(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              Review Reply for {activeApproval?.contact.displayName}
            </DialogTitle>
          </DialogHeader>
          {activeApproval && (
            <div className="space-y-4">
              <div className="rounded-md border bg-muted/40 p-3 text-xs space-y-1">
                <div className="font-semibold text-muted-foreground">Customer Message</div>
                <div>{activeApproval.customerMessage}</div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Proposed Reply (Editable)</label>
                <Textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  className="min-h-[100px]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium">{t('approvals.reassign')}</label>
                  <Select
                    value={activeApproval.assigneeId ?? 'unassigned'}
                    onValueChange={(val) =>
                      reassignMutation.mutate({
                        id: activeApproval.id,
                        assigneeId: val === 'unassigned' ? null : val,
                      })
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {mockAgents.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium">Rejection Reason (optional)</label>
                  <Input
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Tone / policy / inaccurate..."
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button
              variant="destructive"
              onClick={() =>
                activeApproval &&
                decideMutation.mutate({
                  id: activeApproval.id,
                  decision: 'rejected',
                  reason: rejectReason,
                })
              }
            >
              <X className="h-3.5 w-3.5" />
              {t('approvals.reject')}
            </Button>
            <Button
              disabled={!editText.trim()}
              onClick={() =>
                activeApproval &&
                decideMutation.mutate({
                  id: activeApproval.id,
                  decision:
                    editText.trim() !== activeApproval.proposedReply.trim()
                      ? 'edited_approved'
                      : 'approved',
                  editedReply: editText,
                })
              }
            >
              <Check className="h-3.5 w-3.5" />
              {editText.trim() !== activeApproval?.proposedReply.trim()
                ? t('approvals.editAndApprove')
                : t('approvals.approveAndSend')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
