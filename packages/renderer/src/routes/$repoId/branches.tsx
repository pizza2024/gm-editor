import { createFileRoute, useParams } from '@tanstack/react-router';
import { BranchList } from '../../features/branches/BranchList';

export const Route = createFileRoute('/$repoId/branches')({
  component: BranchesPage,
});

function BranchesPage() {
  const { repoId } = useParams({ from: '/$repoId/branches' });
  return <BranchList repoId={repoId} />;
}
