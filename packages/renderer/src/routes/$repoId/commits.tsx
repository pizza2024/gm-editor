import { createFileRoute, useParams } from '@tanstack/react-router';
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from '@workspace/ui';
import { CommitGraph } from '../../components/graph/CommitGraph';
import { CommitList } from '../../features/commits/CommitList';

export const Route = createFileRoute('/$repoId/commits')({
  component: CommitsPage,
});

function CommitsPage() {
  const { repoId } = useParams({ from: '/$repoId/commits' });
  return (
    <ResizablePanelGroup direction="horizontal" className="h-full">
      <ResizablePanel defaultSize={60} minSize={30}>
        <CommitGraph repoId={repoId} />
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel defaultSize={40} minSize={20}>
        <CommitList repoId={repoId} />
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
