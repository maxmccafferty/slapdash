import { useChatStore } from '../state/chat-store.ts';
import { useShellStore } from '../state/shell-store.ts';
import { useProjects } from './ProjectsContext.tsx';
import { useProjectsStore } from './projects-store.ts';

/**
 * The New key. An empty project or one saved by hand gives way to a fresh project straight
 * away (an empty one that was never saved is deleted); otherwise New asks Save / Discard /
 * Cancel first (`NewProjectDialog`). Disabled while a Claude turn is using the project's
 * bus or another project is opening.
 */
export function useNewProject(): { disabled: boolean; onNew: () => void } {
  const actions = useProjects();
  const running = useChatStore((s) => s.running !== null);
  const busy = useProjectsStore((s) => s.busy);
  const openPanel = useShellStore((s) => s.openPanel);
  return {
    disabled: running || busy,
    onNew: () => {
      if (actions.shouldAskBeforeNew()) openPanel('new-project');
      else void actions.newProject({ previous: 'auto' });
    },
  };
}
