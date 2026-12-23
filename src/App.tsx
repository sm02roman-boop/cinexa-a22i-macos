import React from 'react';
import { DisplayProvider, useDisplays } from '@/context/DisplayContext';
import { MacShell } from '@/components/MacShell';
import { OverviewPage } from '@/pages/OverviewPage';
import { HardwareOsdPage } from '@/pages/HardwareOsdPage';
import { AutoMainPage } from '@/pages/AutoMainPage';
import { DisplayModesPage } from '@/pages/DisplayModesPage';
import { ImageEyeCarePage } from '@/pages/ImageEyeCarePage';
import { ProfilesPage } from '@/pages/ProfilesPage';
import { DiagnosticsPage } from '@/pages/DiagnosticsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { AboutPage } from '@/pages/AboutPage';

const Router: React.FC = () => {
  const { activeNav } = useDisplays();
  switch (activeNav) {
    case 'overview':
      return <OverviewPage />;
    case 'hardware-osd':
      return <HardwareOsdPage />;
    case 'auto-main':
      return <AutoMainPage />;
    case 'display-modes':
      return <DisplayModesPage />;
    case 'image-eyecare':
      return <ImageEyeCarePage />;
    case 'profiles':
      return <ProfilesPage />;
    case 'diagnostics':
      return <DiagnosticsPage />;
    case 'settings':
      return <SettingsPage />;
    case 'about':
      return <AboutPage />;
    default:
      return <OverviewPage />;
  }
};

export const App: React.FC = () => (
  <DisplayProvider>
    <MacShell>
      <Router />
    </MacShell>
  </DisplayProvider>
);

export default App;
