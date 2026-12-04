import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { automationApi } from '@/services/api/automationApi';
import { accountsApi } from '@/services/api/accountsApi';
import { queryKeys } from '@/services/api/queryClient';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Switch } from '@/shared/ui/switch';
import { Input } from '@/shared/ui/input';
import { Checkbox } from '@/shared/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { AutomationModeBadge } from '../components/AutomationModeBadge';
import { resolveEffectiveAutomation } from '../utils/resolveEffectiveAutomation';
import type { AutomationMode, AutomationSettings } from '@/types/smartInbox';

export function AutomationSettingsPage() {
  const { t } = useTranslation('smartInbox');
  const qc = useQueryClient();
  const [pendingAiAutoConfirm, setPendingAiAutoConfirm] = useState(false);

  const { data: settings } = useQuery({
    queryKey: queryKeys.automationSettings,
    queryFn: () => automationApi.getSettings(),
  });

  const { data: accounts = [] } = useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => accountsApi.list(),
  });

  const saveMutation = useMutation({
    mutationFn: (next: AutomationSettings) => automationApi.updateSettings(next),
    onSuccess: (next) => {
      qc.setQueryData(queryKeys.automationSettings, next);
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      void qc.invalidateQueries({ queryKey: ['conversation'] });
      toast.success('Automation settings saved');
    },
  });

  if (!settings) return null;

  const updateGlobal = (patch: Partial<AutomationSettings['global']>) => {
    saveMutation.mutate({
      ...settings,
      global: { ...settings.global, ...patch },
    });
  };

  const updateAccount = (accountId: string, mode: AutomationMode) => {
    saveMutation.mutate({
      ...settings,
      accounts: {
        ...settings.accounts,
        [accountId]: { enabled: true, mode },
      },
    });
  };

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold">{t('automation.settingsTitle')}</h1>
        <p className="text-sm text-muted-foreground">
          Precedence: Global Master Switch OFF &gt; Human Pause &gt; Conversation Override &gt;
          Account Setting &gt; Global Default.
        </p>
      </div>

      {/* Global Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Global Controls</CardTitle>
          <CardDescription>
            Master switch and platform-wide defaults for automated messaging.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">{t('automation.masterSwitch')}</div>
              <div className="text-xs text-muted-foreground">
                Turning this OFF immediately forces all conversations to Manual mode.
              </div>
            </div>
            <Switch
              checked={settings.global.masterEnabled}
              onCheckedChange={(checked) => updateGlobal({ masterEnabled: checked })}
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-2 items-center">
            <div>
              <div className="text-sm font-medium">Global Default Mode</div>
              <div className="text-xs text-muted-foreground">
                Used when an account has no specific override.
              </div>
            </div>
            <Select
              value={settings.global.defaultMode}
              onValueChange={(v) => updateGlobal({ defaultMode: v as AutomationMode })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MANUAL">{t('modes.MANUAL.label')}</SelectItem>
                <SelectItem value="SMART_REPLY">{t('modes.SMART_REPLY.label')}</SelectItem>
                <SelectItem value="RULE_BASED">{t('modes.RULE_BASED.label')}</SelectItem>
                <SelectItem value="AI_AUTO">{t('modes.AI_AUTO.label')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* AI Auto Reply Explicit Confirmation */}
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4" />
              <span>AI Auto Reply Safety Confirmation</span>
            </div>
            <p className="text-xs text-muted-foreground">
              AI Auto Reply sends generated responses without per-message human review where the
              24-hour Meta messaging window is open.
            </p>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <Checkbox
                checked={settings.global.aiAutoConfirmed || pendingAiAutoConfirm}
                onCheckedChange={(checked) => {
                  const val = Boolean(checked);
                  setPendingAiAutoConfirm(val);
                  updateGlobal({ aiAutoConfirmed: val });
                }}
              />
              <span>
                I understand that AI Auto Reply sends messages automatically and will monitor
                approvals &amp; execution logs.
              </span>
            </label>
          </div>

          {/* Automated Experience Disclosure (Meta Policy) */}
          <div className="space-y-2 border-t pt-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-500" />
                  Automated Experience Disclosure
                </div>
                <div className="text-xs text-muted-foreground">
                  Recommended by Meta Messaging Policy to inform users and offer human escalation.
                </div>
              </div>
              <Switch
                checked={settings.global.disclosureEnabled}
                onCheckedChange={(checked) => updateGlobal({ disclosureEnabled: checked })}
              />
            </div>
            {settings.global.disclosureEnabled && (
              <Input
                value={settings.global.disclosureText}
                onChange={(e) => updateGlobal({ disclosureText: e.target.value })}
                aria-label="Disclosure text"
              />
            )}
          </div>
        </CardContent>
      </Card>

      {/* Per-Account Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Per-Account Automation Mode</CardTitle>
          <CardDescription>
            Configure default automation behavior and inspect effective mode per account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {accounts.map((acc) => {
            const accSetting = settings.accounts[acc.id]?.mode ?? acc.automationMode;
            const resolved = resolveEffectiveAutomation({
              settings,
              account: acc,
              pausedByHuman: false,
            });
            return (
              <div
                key={acc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{acc.handle}</span>
                    <AutomationModeBadge mode={resolved.effectiveMode} compact />
                  </div>
                  <p className="text-xs text-muted-foreground">{resolved.explanation}</p>
                </div>

                <div className="flex items-center gap-2">
                  <Select
                    value={accSetting}
                    onValueChange={(v) => updateAccount(acc.id, v as AutomationMode)}
                  >
                    <SelectTrigger className="w-44 h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MANUAL">{t('modes.MANUAL.label')}</SelectItem>
                      <SelectItem value="SMART_REPLY">{t('modes.SMART_REPLY.label')}</SelectItem>
                      <SelectItem value="RULE_BASED">{t('modes.RULE_BASED.label')}</SelectItem>
                      <SelectItem
                        value="AI_AUTO"
                        disabled={!settings.global.aiAutoConfirmed}
                      >
                        {t('modes.AI_AUTO.label')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={() => updateAccount(acc.id, 'MANUAL')}
                  >
                    Reset to Manual
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
