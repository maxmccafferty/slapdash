import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App.tsx';
import { NEW_PROMPT_TITLE } from '../../src/projects/NewProjectDialog.tsx';
import { ProjectsProvider, type ProjectsActions } from '../../src/projects/ProjectsContext.tsx';
import { resetProjectsStore, useProjectsStore } from '../../src/projects/projects-store.ts';
import { useChatStore } from '../../src/state/chat-store.ts';
import { useShellStore } from '../../src/state/shell-store.ts';
import { setViewportWidth } from '../setup.ts';

function stub(ask: boolean, saveOk = true): ProjectsActions {
  return {
    openProject: vi.fn(async () => true),
    newProject: vi.fn(async () => {}),
    shouldAskBeforeNew: vi.fn(() => ask),
    save: vi.fn(async () => saveOk),
    importFile: vi.fn(async () => true),
    openSample: vi.fn(async () => true),
    prepareList: vi.fn(async () => {}),
    clearError: vi.fn(),
    signOut: vi.fn(async () => {}),
  };
}

function renderApp(actions: ProjectsActions) {
  render(
    <ProjectsProvider controller={actions}>
      <App actions={{ onSave: () => {}, onLoad: () => {}, onUndo: () => {}, onRedo: () => {} }} />
    </ProjectsProvider>,
  );
}

const prompt = () => screen.queryByRole('alertdialog', { name: NEW_PROMPT_TITLE });

beforeEach(() => {
  resetProjectsStore();
});

describe('New (desktop)', () => {
  it('sits first in the File group: New, Save, Load', () => {
    renderApp(stub(false));
    const file = screen.getByRole('group', { name: 'File' });
    expect(within(file).getAllByRole('button').map((b) => b.textContent)).toEqual(['New', 'Save', 'Load']);
  });

  it('an empty project, or one saved by hand: starts the new one at once, no prompt', async () => {
    const actions = stub(false);
    renderApp(actions);
    await userEvent.setup().click(screen.getByRole('button', { name: 'New' }));
    expect(prompt()).toBeNull();
    expect(actions.newProject).toHaveBeenCalledWith({ previous: 'auto' });
    expect(actions.save).not.toHaveBeenCalled();
  });

  it('never saved by hand: asks, with focus on Save, and the destructive Discard', async () => {
    const actions = stub(true);
    renderApp(actions);
    await userEvent.setup().click(screen.getByRole('button', { name: 'New' }));
    const d = prompt()!;
    expect(d).toHaveAttribute('aria-modal', 'true');
    expect(d.closest('main')).not.toBeNull();
    expect(within(d).getByRole('button', { name: 'Save' })).toHaveFocus();
    expect(within(d).getByRole('button', { name: 'Discard' }).className).toMatch(/danger/);
    expect(actions.newProject).not.toHaveBeenCalled();
  });

  it('Save saves, then opens the new project, keeping this one', async () => {
    const actions = stub(true);
    renderApp(actions);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'New' }));
    await user.click(within(prompt()!).getByRole('button', { name: 'Save' }));
    expect(actions.save).toHaveBeenCalledTimes(1);
    expect(actions.newProject).toHaveBeenCalledWith({ previous: 'keep' });
  });

  it('a Save that fails keeps the prompt and opens nothing', async () => {
    const actions = stub(true, false);
    renderApp(actions);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'New' }));
    await user.click(within(prompt()!).getByRole('button', { name: 'Save' }));
    expect(actions.newProject).not.toHaveBeenCalled();
    expect(prompt()).not.toBeNull();
  });

  it('Discard opens the new project and deletes this one', async () => {
    const actions = stub(true);
    renderApp(actions);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'New' }));
    await user.click(within(prompt()!).getByRole('button', { name: 'Discard' }));
    expect(actions.save).not.toHaveBeenCalled();
    expect(actions.newProject).toHaveBeenCalledWith({ previous: 'discard' });
  });

  it('Cancel, or Escape, closes it, changes nothing and returns focus to New', async () => {
    const actions = stub(true);
    renderApp(actions);
    const user = userEvent.setup();
    const key = screen.getByRole('button', { name: 'New' });
    await user.click(key);
    await user.click(within(prompt()!).getByRole('button', { name: 'Cancel' }));
    expect(prompt()).toBeNull();
    expect(key).toHaveFocus();
    await user.click(key);
    await user.keyboard('{Escape}');
    expect(prompt()).toBeNull();
    expect(key).toHaveFocus();
    expect(actions.save).not.toHaveBeenCalled();
    expect(actions.newProject).not.toHaveBeenCalled();
  });

  it('keeps focus inside: Tab wraps from Cancel to Save and back', async () => {
    renderApp(stub(true));
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'New' }));
    const d = prompt()!;
    await user.tab();
    await user.tab();
    expect(within(d).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.tab();
    expect(within(d).getByRole('button', { name: 'Save' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(within(d).getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('is disabled while a Claude turn is running', () => {
    useChatStore.setState({ running: { turnId: 't1', itemId: 'i1', working: true } });
    renderApp(stub(true));
    expect(screen.getByRole('button', { name: 'New' })).toBeDisabled();
    act(() => useChatStore.setState({ running: null }));
    expect(screen.getByRole('button', { name: 'New' })).toBeEnabled();
  });

  it('is disabled while another project is opening', () => {
    useProjectsStore.setState({ busy: true });
    renderApp(stub(true));
    expect(screen.getByRole('button', { name: 'New' })).toBeDisabled();
  });
});

describe('New (phone)', () => {
  it('is in the project popover with Save and Load, and asks the same way', async () => {
    setViewportWidth(390);
    const actions = stub(true);
    renderApp(actions);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Project' }));
    const pop = screen.getByRole('dialog', { name: 'Project' });
    expect(within(pop).getAllByRole('button').map((b) => b.textContent).slice(0, 3)).toEqual(['New', 'Save', 'Load']);
    await user.click(within(pop).getByRole('button', { name: 'New' }));
    expect(useShellStore.getState().phone.popover).toBeNull();
    await user.click(within(prompt()!).getByRole('button', { name: 'Discard' }));
    expect(actions.newProject).toHaveBeenCalledWith({ previous: 'discard' });
  });
});

describe('Reset view', () => {
  it('desktop: a quiet button directly above the zoom readout asks the view to reset', async () => {
    renderApp(stub(false));
    const readout = screen.getByTestId('zoom-readout');
    const reset = screen.getByRole('button', { name: 'Reset view' });
    expect(readout.previousElementSibling).toBe(reset);
    const before = useShellStore.getState().resetViewSeq;
    await userEvent.setup().click(reset);
    expect(useShellStore.getState().resetViewSeq).toBe(before + 1);
  });

  it('phone: an icon-only key with a name and tooltip', async () => {
    setViewportWidth(390);
    renderApp(stub(false));
    const reset = screen.getByRole('button', { name: 'Reset view' });
    expect(reset).toHaveAttribute('title', 'Reset view');
    const before = useShellStore.getState().resetViewSeq;
    await userEvent.setup().click(reset);
    await waitFor(() => expect(useShellStore.getState().resetViewSeq).toBe(before + 1));
  });
});
