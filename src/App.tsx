import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider, useApp } from './context/AppContext';
import type { TabType } from './types';
import { LeftPanel } from './components/LeftPanel';
import { CenterPanel } from './components/CenterPanel';
import { RightPanel } from './components/RightPanel';
import { AuthScreen } from './components/auth/AuthScreen';
import {
  Menu,
  MessageSquare,
  X,
  LayoutDashboard,
  CheckSquare,
  FolderKanban,
  Settings,
  ChevronRight,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

const profileShortName = (name: string) => {
  const trimmed = name.trim();
  return trimmed ? trimmed[0].toUpperCase() : 'S';
};

const DashboardLayout: React.FC = () => {
  const { activeTab, setActiveTab, messages, profile } = useApp();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [tabletChatOpen, setTabletChatOpen] = useState(false);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('taskmate_sidebar_collapsed') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('taskmate_sidebar_collapsed', String(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  const lastMessage = messages[messages.length - 1];
  const botBadgeCount = lastMessage && lastMessage.sender === 'bot' && activeTab !== 'chat' ? 1 : 0;

  const bottomNavItems: {
    id: TabType;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: boolean;
  }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare },
    { id: 'projects-goals', label: 'Projects', icon: FolderKanban },
    { id: 'chat', label: 'Assistant', icon: MessageSquare, badge: botBadgeCount > 0 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#f8f9fc] dark:bg-dark-950 text-neutral-800 dark:text-neutral-100 font-sans relative">
      {/* Mobile Top Header */}
      <header className="md:hidden absolute top-0 left-0 right-0 h-14 bg-white/85 dark:bg-dark-900/70 backdrop-blur-md border-b border-neutral-200/35 dark:border-white/5 px-4 flex items-center justify-between z-30">
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(true)}
          className="p-2 rounded-xl text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 h-10 w-10 flex items-center justify-center cursor-pointer"
          aria-label="Open Navigation Sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-1.5">
          <div className="h-7 w-7 rounded-lg bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center text-white text-xs font-black">
            T
          </div>
          <span className="font-extrabold text-sm tracking-tight text-neutral-900 dark:text-neutral-50">
            TaskMateAI
          </span>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className="h-8 w-8 rounded-full bg-brand-500/10 dark:bg-brand-500/25 flex items-center justify-center text-brand-600 dark:text-brand-400 text-xs font-bold border border-brand-500/20 cursor-pointer"
          aria-label="Open Settings"
        >
          {profileShortName(profile.name)}
        </button>
      </header>

      {/* Desktop / Tablet Sidebar */}
      <div className="hidden md:block flex-shrink-0 h-full">
        <LeftPanel
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        />
      </div>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.45 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="md:hidden fixed inset-0 bg-black/60 z-40"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 26, stiffness: 240 }}
              className="md:hidden fixed top-0 bottom-0 left-0 w-72 h-full z-50"
            >
              <div className="absolute top-4 right-4 z-50">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-1.5 rounded-full bg-neutral-100 dark:bg-dark-800 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
                  aria-label="Close Sidebar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <LeftPanel
                onNavigate={() => setMobileSidebarOpen(false)}
                onMobileChatOpen={() => {
                  setMobileSidebarOpen(false);
                  setActiveTab('chat');
                }}
                mobileChatBadge={botBadgeCount}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <main className="flex-1 h-full overflow-hidden pt-14 md:pt-0 pb-16 md:pb-0 relative">
        <CenterPanel />

        {/* Tablet Floating Assistant Toggle */}
        <button
          type="button"
          onClick={() => setTabletChatOpen(!tabletChatOpen)}
          className="hidden md:flex lg:hidden absolute bottom-6 right-6 h-12 w-12 rounded-full bg-brand-600 hover:bg-brand-500 text-white shadow-lg items-center justify-center cursor-pointer z-10"
          aria-label="Toggle Task Assistant"
        >
          {tabletChatOpen ? <ChevronRight className="h-5 w-5" /> : <MessageSquare className="h-5 w-5" />}
        </button>
      </main>

      {/* Desktop Assistant Panel */}
      {activeTab !== 'chat' && (
        <div className="hidden lg:block flex-shrink-0 h-full">
          <RightPanel isOpen={true} />
        </div>
      )}

      {/* Tablet Slide-out Assistant */}
      <AnimatePresence>
        {tabletChatOpen && activeTab !== 'chat' && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.25 }}
              exit={{ opacity: 0 }}
              onClick={() => setTabletChatOpen(false)}
              className="hidden md:block lg:hidden fixed inset-0 bg-black/40 z-30"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 220 }}
              className="hidden md:block lg:hidden fixed top-0 bottom-0 right-0 w-[380px] h-full z-40 shadow-2xl"
            >
              <RightPanel isOpen={true} onClose={() => setTabletChatOpen(false)} />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-white/95 dark:bg-dark-900/80 backdrop-blur-lg border-t border-neutral-200/35 dark:border-white/5 flex items-center justify-around z-30"
      >
        {bottomNavItems.map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center flex-1 h-full py-2 relative transition-colors cursor-pointer ${
                isActive
                  ? 'text-brand-600 dark:text-brand-400'
                  : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {item.badge && (
                  <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-brand-500" />
                )}
              </div>
              <span className="text-[10px] font-bold mt-1">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

const AppShell: React.FC = () => {
  const { user, loading, isConfigured, isGuestMode } = useAuth();

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#f8f9fc] dark:bg-dark-950 text-neutral-500 text-sm font-semibold">
        Loading TaskMateAI...
      </div>
    );
  }

  if (isConfigured && !user && !isGuestMode) {
    return <AuthScreen />;
  }

  return (
    <AppProvider>
      <DashboardLayout />
    </AppProvider>
  );
};

function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

export default App;
