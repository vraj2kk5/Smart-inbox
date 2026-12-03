import { useTranslation } from 'react-i18next';
import { Bot, Sparkles, User, Workflow } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import type { AutomationMode } from '@/types/smartInbox';

const MODE_META: Record<
  AutomationMode,
  {
    icon: typeof User;
    variant: 'secondary' | 'info' | 'purple' | 'warning';
  }
> = {
  MANUAL: { icon: User, variant: 'secondary' },
  SMART_REPLY: { icon: Sparkles, variant: 'info' },
  RULE_BASED: { icon: Workflow, variant: 'purple' },
  AI_AUTO: { icon: Bot, variant: 'warning' },
};

export function AutomationModeBadge({
  mode,
  compact = false,
}: {
  mode: AutomationMode;
  compact?: boolean;
}) {
  const { t } = useTranslation('smartInbox');
  const meta = MODE_META[mode];
  const Icon = meta.icon;

  return (
    <Badge
      variant={meta.variant}
      className={compact ? 'px-1.5 py-0 text-[10px] gap-1' : 'gap-1'}
      title={t(`modes.${mode}.description`)}
    >
      <Icon className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
      <span>{t(`modes.${mode}.label`)}</span>
    </Badge>
  );
}
