import { createFileRoute, useParams } from '@tanstack/react-router';
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from '@workspace/ui';
import { CommitGraph } from '../../components/graph/CommitGraph';
import { StagingPanel } from '../../features/staging/StagingPanel';

export const Route = createFileRoute('/$repoId/')({
  component: RepoOverview,
});

function RepoOverview() {
  const { repoId } = useParams({ from: '/$repoId/' });
  return (
    <ResizablePanelGroup direction="horizontal" className="h-full">
      <ResizablePanel defaultSize={70} minSize={40}>
        <CommitGraph repoId={repoId} />
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel defaultSize={30} minSize={20}>
        <StagingPanel repoId={repoId} />
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
