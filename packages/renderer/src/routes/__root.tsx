import { createRootRoute, Outlet } from '@tanstack/react-router';
import { AppShell } from '../components/layout/AppShell';
import { RepoSidebar } from '../components/layout/RepoSidebar';
import { TitleBar } from '../components/layout/TitleBar';

export const Route = createRootRoute({
  component: RootComponent,
});

function RootComponent() {
  return (
    <AppShell sidebar={<RepoSidebar />}>
      <TitleBar />
      <Outlet />
    </AppShell>
  );
}
