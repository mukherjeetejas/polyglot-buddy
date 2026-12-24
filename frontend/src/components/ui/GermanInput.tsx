import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
  type InputHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import clsx from 'clsx';
import { insertAtCursor } from '@/lib/normalize';
import { useHotkey } from '@/lib/hooks';
import { Kbd } from './Card';

const LOWER = ['ä', 'ö', 'ü', 'ß'];
const UPPER = ['Ä', 'Ö', 'Ü'];

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * Umlaut buttons that insert at the cursor of the given field.
 * ä ö ü ß are always visible; Ctrl+. toggles the full helper (adds Ä Ö Ü).
 */
export function UmlautBar({
  fieldRef,
  value,
  onChange,
  disabled,
  expanded: expandedProp,
}: {
  fieldRef: React.RefObject<Field | null>;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  expanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(!!expandedProp);
  useHotkey(
    (e) => e.ctrlKey && e.key === '.',
    () => {
      setExpanded((x) => !x);
      fieldRef.current?.focus();
    },
    { allowInInputs: true, enabled: !disabled },
  );
  const insert = (ch: string) => {
    const el = fieldRef.current;
    const { value: next, caret } = insertAtCursor(value, el?.selectionStart ?? null, el?.selectionEnd ?? null, ch);
    onChange(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  };
  const keys = expanded ? [...LOWER, ...UPPER] : LOWER;
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5" role="group" aria-label="Insert German characters">
      {keys.map((ch) => (
        <button
          key={ch}
          type="button"
          lang="de"
          disabled={disabled}
          // keep focus (and caret) in the field
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insert(ch)}
          aria-label={`Insert ${ch}`}
          className="h-11 min-w-[44px] rounded-[10px] border border-rule bg-card px-2 font-serif text-[18px] text-ink transition-colors duration-150 hover:border-ink-3 hover:bg-paper-2 disabled:opacity-40"
        >
          {ch}
        </button>
      ))}
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setExpanded((x) => !x)}
        className="ml-1 hidden h-11 items-center gap-1.5 rounded-[10px] px-2 text-[12px] text-ink-3-text hover:text-ink sm:inline-flex"
        aria-pressed={expanded}
      >
        {expanded ? 'Fewer' : 'Capitals'} <Kbd>Ctrl</Kbd>
        <Kbd>.</Kbd>
      </button>
    </div>
  );
}

const fieldBase =
  'w-full rounded-[14px] border border-rule bg-card px-4 text-ink placeholder:text-ink-3-text outline-none transition-[border-color,box-shadow] duration-200 ' +
  'focus:border-ink-3 focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--signal)_22%,transparent)] focus-visible:outline-none disabled:opacity-70';

type GermanInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'size'> & {
  value: string;
  onValueChange: (v: string) => void;
  showUmlauts?: boolean;
  size?: 'md' | 'lg';
};

/** German text input: lang="de", no autocapitalize, no spellcheck (it would give answers away). */
export const GermanInput = forwardRef<HTMLInputElement, GermanInputProps>(function GermanInput(
  { value, onValueChange, showUmlauts = true, className, size = 'md', disabled, ...rest },
  ref,
) {
  const inner = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inner.current as HTMLInputElement);
  const set = useCallback((v: string) => onValueChange(v), [onValueChange]);
  return (
    <div>
      <input
        ref={inner}
        lang="de"
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={value}
        disabled={disabled}
        onChange={(e) => set(e.target.value)}
        className={clsx(fieldBase, size === 'lg' ? 'h-[60px] font-serif text-[22px]' : 'h-12 text-[16px]', className)}
        {...rest}
      />
      {showUmlauts && <UmlautBar fieldRef={inner} value={value} onChange={set} disabled={disabled} />}
    </div>
  );
});

type GermanTextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & {
  value: string;
  onValueChange: (v: string) => void;
};

export const GermanTextarea = forwardRef<HTMLTextAreaElement, GermanTextareaProps>(function GermanTextarea(
  { value, onValueChange, className, disabled, ...rest },
  ref,
) {
  const inner = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => inner.current as HTMLTextAreaElement);
  return (
    <div>
      <textarea
        ref={inner}
        lang="de"
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={value}
        disabled={disabled}
        onChange={(e) => onValueChange(e.target.value)}
        className={clsx(fieldBase, 'german-serif min-h-[220px] resize-y py-4 text-[18px] leading-[1.65]', className)}
        {...rest}
      />
      <UmlautBar fieldRef={inner} value={value} onChange={onValueChange} disabled={disabled} />
    </div>
  );
});

export function TextField({
  label,
  error,
  hint,
  id,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string; id: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-bold text-ink-2">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        className={clsx(fieldBase, 'h-12 text-[15px]', error && '!border-die')}
        {...rest}
      />
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-[13px] font-medium text-die-ink">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="muted mt-1.5 text-[12.5px]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
