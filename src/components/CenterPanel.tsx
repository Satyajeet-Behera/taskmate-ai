import React from 'react';
import { useApp } from '../context/AppContext';
import { DashboardView } from './CenterPanel/DashboardView';
import { TaskListView } from './CenterPanel/TaskListView';
import { ProjectsGoalsView } from './CenterPanel/ProjectsGoalsView';
import { SettingsView } from './CenterPanel/SettingsView';
import { RightPanel } from './RightPanel';
import { AnimatePresence, motion } from 'framer-motion';

export const CenterPanel: React.FC = () => {
  const { activeTab } = useApp();

  const renderView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardView />;
      case 'tasks':
        return <TaskListView />;
      case 'projects-goals':
        return <ProjectsGoalsView />;
      case 'settings':
        return <SettingsView />;
      case 'chat':
        return <RightPanel isOpen={true} />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="flex-1 h-full overflow-hidden p-4 sm:p-6 lg:p-8 flex flex-col bg-white/30 dark:bg-dark-900/10 backdrop-blur-sm relative">
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="flex-1 h-full overflow-hidden"
        >
          {renderView()}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
