import { createFileRoute, useParams } from '@tanstack/react-router';
import { TagList } from '../../features/tags/TagList';

export const Route = createFileRoute('/$repoId/tags')({
  component: TagsPage,
});

function TagsPage() {
  const { repoId } = useParams({ from: '/$repoId/tags' });
  return <TagList repoId={repoId} />;
}
