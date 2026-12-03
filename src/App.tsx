import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { queryClient, queryKeys } from '@/services/api/queryClient';
import { approvalsApi } from '@/services/api/approvalsApi';
import { ThemeProvider } from '@/shared/layout/ThemeProvider';
import { MockAuthProvider } from '@/shared/auth/MockAuthProvider';
import { RealtimeProvider } from '@/services/realtime/RealtimeProvider';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { AppRouter } from '@/routes/AppRouter';

function RoutedApp() {
  const { data: pending = [] } = useQuery({
    queryKey: queryKeys.approvals('pending'),
    queryFn: () => approvalsApi.list('pending'),
    staleTime: 15_000,
  });

  return <AppRouter pendingApprovalsCount={pending.length} />;
}

export function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <MockAuthProvider>
          <RealtimeProvider>
            <TooltipProvider delayDuration={250}>
              <BrowserRouter>
                <RoutedApp />
              </BrowserRouter>
              <Toaster richColors position="top-right" />
            </TooltipProvider>
          </RealtimeProvider>
        </MockAuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
