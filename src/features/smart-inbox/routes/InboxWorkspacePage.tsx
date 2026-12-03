import { cn } from '@/shared/utils/cn';
import { useInboxUiStore } from '../store/useInboxUiStore';
import { ConversationListPanel } from '../components/ConversationListPanel';
import { ChatThreadPanel } from '../components/ChatThreadPanel';
import { ContactContextPanel } from '../components/ContactContextPanel';

export function InboxWorkspacePage() {
  const { mobileView } = useInboxUiStore();

  return (
    <div className="grid h-full w-full grid-cols-1 md:grid-cols-[320px_1fr] xl:grid-cols-[340px_1fr_320px] overflow-hidden">
      {/* Left: Conversations */}
      <div
        className={cn(
          'h-full min-h-0 overflow-hidden',
          mobileView === 'list' ? 'block' : 'hidden md:block',
        )}
      >
        <ConversationListPanel />
      </div>

      {/* Middle: Chat */}
      <div
        className={cn(
          'h-full min-h-0 overflow-hidden',
          mobileView === 'chat' ? 'block' : 'hidden md:block',
        )}
      >
        <ChatThreadPanel />
      </div>

      {/* Right: Contact & Automation */}
      <div
        className={cn(
          'h-full min-h-0 overflow-hidden',
          mobileView === 'context' ? 'block' : 'hidden xl:block',
        )}
      >
        <ContactContextPanel />
      </div>
    </div>
  );
}
