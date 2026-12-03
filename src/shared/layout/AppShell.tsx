import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  BookOpen,
  Bot,
  CheckSquare,
  Inbox,
  ListChecks,
  Menu,
  Moon,
  Settings,
  Sun,
  Wifi,
  WifiOff,
  X,
  FlaskConical,
} from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { API_MODE } from '@/services/api/apiClient';
import { useRealtime } from '@/services/realtime/RealtimeProvider';
import { useTheme } from './ThemeProvider';
import { useAuth } from '@/shared/auth/MockAuthProvider';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

interface AppShellProps {
  pendingApprovalsCount?: number;
}

export function AppShell({ pendingApprovalsCount = 0 }: AppShellProps) {
  const { t } = useTranslation('smartInbox');
  const { connectionState } = useRealtime();
  const { resolvedTheme, setTheme } = useTheme();
  const { user } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navItems = [
    { to: '/inbox', label: t('nav.inbox'), icon: Inbox, end: true },
    {
      to: '/inbox/approvals',
      label: t('nav.approvals'),
      icon: CheckSquare,
      badge: pendingApprovalsCount,
    },
    { to: '/inbox/automation', label: t('nav.automation'), icon: Bot, end: true },
    { to: '/inbox/automation/rules', label: t('nav.rules'), icon: ListChecks },
    { to: '/inbox/automation/history', label: t('nav.activity'), icon: Activity },
    { to: '/inbox/knowledge-base', label: t('nav.knowledgeBase'), icon: BookOpen },
    { to: '/inbox/automation/settings', label: t('nav.settings'), icon: Settings },
  ];

  const toggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r bg-card transition-transform duration-200 lg:static lg:translate-x-0',
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Primary navigation"
      >
        <div className="flex h-14 items-center justify-between border-b px-4">
          <div className="flex items-center gap-2 font-semibold tracking-tight">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground text-xs font-bold">
              SI
            </div>
            <span className="text-sm">{t('app.title')}</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                  )
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <Badge variant="warning" className="px-1.5 py-0 text-[11px]">
                    {item.badge}
                  </Badge>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t p-3 text-xs text-muted-foreground">
          <div className="flex items-center justify-between">
            <span className="font-medium text-foreground truncate">{user?.name}</span>
            <Badge variant="outline" className="text-[10px]">
              {user?.role}
            </Badge>
          </div>
          <div className="truncate text-[11px]">{user?.email}</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between border-b bg-card px-4 gap-3">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </Button>

            {API_MODE === 'mock' && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge
                    variant="warning"
                    className="gap-1.5 cursor-help"
                    data-testid="mock-mode-badge"
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    <span>{t('app.mockModeBadge')}</span>
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>{t('app.mockModeTooltip')}</TooltipContent>
              </Tooltip>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* Realtime connection indicator */}
            <div
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
              data-testid="realtime-status"
              aria-live="polite"
            >
              {connectionState === 'connected' ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="hidden sm:inline">{t('app.realtime.connected')}</span>
                </>
              ) : connectionState === 'reconnecting' ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-amber-500 animate-pulse" />
                  <span className="hidden sm:inline">{t('app.realtime.reconnecting')}</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-destructive" />
                  <span className="hidden sm:inline">{t('app.realtime.offline')}</span>
                </>
              )}
            </div>

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={t('app.theme.label')}
              data-testid="theme-toggle"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
