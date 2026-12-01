import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { Key } from '../components/Key.tsx';
import { useDismiss } from '../hooks/useDismiss.ts';
import { useChatStore } from '../state/chat-store.ts';
import { useModelStore } from '../state/model-store.ts';
import { useShellStore } from '../state/shell-store.ts';
import { useProjects } from './ProjectsContext.tsx';
import { useProjectsStore } from './projects-store.ts';
import styles from './NewProjectDialog.module.css';

export const NEW_PROMPT_TITLE = 'Save this project before starting a new one?';

const TABBABLE = 'button:not([disabled])';

export interface NewProjectDialogProps {
  variant: 'desktop' | 'phone';
  /** The key that opened it (New, or Project on the phone): Cancel and Escape return focus there. */
  triggerRef: RefObject<HTMLElement | null>;
}

/**
 * New's prompt for a project that was never saved by hand. Save saves it (it stays in
 * Projects) and opens a fresh project; Discard deletes it from Projects and opens a fresh
 * one; Cancel (or Escape) changes nothing. Focus starts on Save and stays inside.
 */
export function NewProjectDialog({ variant, triggerRef }: NewProjectDialogProps) {
  const titleId = useId();
  const textId = useId();
  const ref = useRef<HTMLElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const actions = useProjects();
  const name = useModelStore((s) => s.project?.name) ?? 'This project';
  const running = useChatStore((s) => s.running !== null);
  const busy = useProjectsStore((s) => s.busy);
  const closePanel = useShellStore((s) => s.closePanel);
  const [pending, setPending] = useState(false);
  const disabled = pending || busy || running;

  useDismiss(true, ref, triggerRef, closePanel, { outside: false });
  useEffect(() => {
    saveRef.current?.focus();
  }, []);

  const cancel = () => {
    closePanel();
    triggerRef.current?.focus();
  };

  const run = async (fn: () => Promise<void>) => {
    setPending(true);
    try {
      await fn();
    } finally {
      setPending(false);
    }
  };

  const onSave = () =>
    run(async () => {
      // A save that fails says why in the chat; the prompt stays so you can choose again.
      if (await actions.save()) await actions.newProject({ previous: 'keep' });
    });
  const onDiscard = () => run(() => actions.newProject({ previous: 'discard' }));

  // Tab and Shift+Tab wrap inside the dialog.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab' || !ref.current) return;
    const items = [...ref.current.querySelectorAll<HTMLElement>(TABBABLE)];
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) {
      event.preventDefault();
      return;
    }
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === ref.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className={styles.scrim}>
      <section
        ref={ref}
        className={[styles.dialog, styles[variant]].join(' ')}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        aria-busy={pending || undefined}
        tabIndex={-1}
        data-variant={variant}
        onKeyDown={onKeyDown}
      >
        <h2 id={titleId} className={styles.title}>
          {NEW_PROMPT_TITLE}
        </h2>
        <p id={textId} className={styles.text}>
          &ldquo;{name}&rdquo; hasn&rsquo;t been saved. Save keeps it in Projects. Discard deletes it.
        </p>
        <div className={styles.actions}>
          <Key ref={saveRef} label="Save" icon="save" tone="dark" disabled={disabled} onClick={() => void onSave()} />
          <Key label="Discard" tone="danger" disabled={disabled} onClick={() => void onDiscard()} />
          <Key label="Cancel" disabled={pending} onClick={cancel} />
        </div>
      </section>
    </div>
  );
}
