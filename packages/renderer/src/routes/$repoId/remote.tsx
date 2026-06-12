import { createFileRoute, useParams } from '@tanstack/react-router';
import { RemotePanel } from '../../features/remote/RemotePanel';

export const Route = createFileRoute('/$repoId/remote')({
  component: RemotePage,
});

function RemotePage() {
  const { repoId } = useParams({ from: '/$repoId/remote' });
  return <RemotePanel repoId={repoId} />;
}
