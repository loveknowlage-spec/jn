import { WorkspaceProvider } from './context/WorkspaceContext';
import { AppShell } from './components/AppShell';
import { ConfirmAndToastLayer } from './components/ConfirmDialog';

export default function App() {
  return (
    <WorkspaceProvider>
      <AppShell />
      <ConfirmAndToastLayer />
    </WorkspaceProvider>
  );
}
