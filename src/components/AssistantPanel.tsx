import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type {
  AssistantAction,
  AssistantContext,
  AssistantMessage,
  AssistantProvider,
} from '../types/assistant';

interface Props {
  provider: AssistantProvider;
  context: AssistantContext;
  onActions: (actions: readonly AssistantAction[]) => void;
}

const EXAMPLES = [
  'Which unprotected sites near large forests score highest?',
  'Why is the selected site ranked where it is?',
  'Show only pasture sites over 40 ha.',
];

export function AssistantPanel({ provider, context, onActions }: Props) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nextId = useRef(1);
  const abortRef = useRef<AbortController | null>(null);
  const bodyId = useId();
  const inputId = useId();

  useEffect(() => () => abortRef.current?.abort(), []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const question = draft.trim();
    if (!question || pending) return;
    const push = (role: AssistantMessage['role'], text: string) => {
      const id = nextId.current++;
      setMessages((prev) => [...prev, { id, role, text }]);
    };
    push('user', question);
    setDraft('');
    setPending(true);
    setError(null);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    provider
      .ask(question, context, { signal: controller.signal })
      .then((reply) => {
        push('assistant', reply.text);
        if (reply.actions?.length) onActions(reply.actions);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'The assistant could not answer.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setPending(false);
      });
  };

  return (
    <section className="assistant" aria-label="Assistant">
      <button
        type="button"
        className="assistant__toggle"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => {
          setOpen((o) => !o);
        }}
      >
        <span>Ask the assistant</span>
        {!provider.connected && <span className="badge">Not connected</span>}
        <span className="assistant__chevron" aria-hidden="true">
          {open ? '▾' : '▸'}
        </span>
      </button>

      <div id={bodyId} className="assistant__body" hidden={!open}>
        {messages.length === 0 && (
          <div className="assistant__intro">
            <p>
              A restoration-ecology assistant will answer questions about these sites and adjust the
              map for you. Try a question like:
            </p>
            <ul>
              {EXAMPLES.map((q) => (
                <li key={q}>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => {
                      setDraft(q);
                    }}
                  >
                    {q}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="assistant__log" role="log" aria-live="polite">
          {messages.map((m) => (
            <p key={m.id} className={`message message--${m.role}`}>
              <span className="visually-hidden">{m.role === 'user' ? 'You: ' : 'Assistant: '}</span>
              {m.text}
            </p>
          ))}
          {pending && <p className="message message--assistant">Thinking…</p>}
        </div>
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}

        <form className="assistant__form" onSubmit={submit}>
          <label htmlFor={inputId} className="visually-hidden">
            Question for the assistant
          </label>
          <input
            id={inputId}
            type="text"
            value={draft}
            placeholder="Ask about these sites…"
            autoComplete="off"
            onChange={(e) => {
              setDraft(e.target.value);
            }}
          />
          <button type="submit" className="button" disabled={pending || !draft.trim()}>
            Send
          </button>
        </form>
      </div>
    </section>
  );
}
