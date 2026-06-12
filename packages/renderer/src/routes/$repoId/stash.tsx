import { createFileRoute, useParams } from '@tanstack/react-router';
import { StashList } from '../../features/stash/StashList';

export const Route = createFileRoute('/$repoId/stash')({
  component: StashPage,
});

function StashPage() {
  const { repoId } = useParams({ from: '/$repoId/stash' });
  return <StashList repoId={repoId} />;
}
