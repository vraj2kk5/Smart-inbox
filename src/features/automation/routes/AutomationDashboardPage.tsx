import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FlaskConical } from 'lucide-react';
import { automationApi } from '@/services/api/automationApi';
import { accountsApi } from '@/services/api/accountsApi';
import { queryKeys } from '@/services/api/queryClient';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';

export function AutomationDashboardPage() {
  const { t } = useTranslation('smartInbox');
  const [accountId, setAccountId] = useState('all');

  const { data: accounts = [] } = useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => accountsApi.list(),
  });

  const { data: summary } = useQuery({
    queryKey: queryKeys.automationSummary({ accountId }),
    queryFn: () => automationApi.getSummary({ accountId }),
  });

  const stats = summary
    ? [
        { label: 'Incoming Messages', value: summary.totalIncomingMessages },
        { label: 'Manual Replies', value: summary.manualReplies },
        { label: 'Automated Replies', value: summary.automatedReplies },
        { label: 'AI-Generated Replies', value: summary.aiGeneratedReplies },
        { label: 'Pending Approvals', value: summary.pendingApprovals },
        { label: 'Failed Executions', value: summary.failedExecutions },
        { label: 'Active Rules', value: summary.activeRules },
      ]
    : [];

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-semibold">{t('automation.dashboardTitle')}</h1>
          <Badge variant="warning" className="gap-1">
            <FlaskConical className="h-3 w-3" />
            Simulated Metrics
          </Badge>
        </div>

        <Select value={accountId} onValueChange={setAccountId}>
          <SelectTrigger className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Instagram Accounts</SelectItem>
            {accounts.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.handle}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-3 grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardHeader className="pb-1">
              <CardDescription className="text-xs">{s.label}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{s.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">7-Day Reply Breakdown (Simulated)</CardTitle>
          <CardDescription>
            Manual vs. Rule-Based Auto vs. AI-Generated replies across connected accounts.
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          {summary && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="date" className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip />
                <Bar dataKey="manual" name="Manual" fill="#64748b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ruleBased" name="Rule-Based" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="aiGenerated" name="AI-Generated" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
