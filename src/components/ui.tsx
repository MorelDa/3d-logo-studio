import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, X } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

type ButtonVariant = 'default' | 'accent' | 'ghost' | 'outline' | 'danger';

export function Button({
  children,
  onClick,
  variant = 'default',
  icon,
  disabled,
  className = '',
  title,
  type = 'button',
}: {
  children?: ReactNode;
  onClick?: () => void;
  variant?: ButtonVariant;
  icon?: ReactNode;
  disabled?: boolean;
  className?: string;
  title?: string;
  type?: 'button' | 'submit';
}) {
  const variants: Record<ButtonVariant, string> = {
    default: 'btn-default',
    accent: 'btn-accent',
    ghost: 'btn-ghost',
    outline: 'btn-outline',
    danger: 'btn-danger',
  };
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`btn ${variants[variant]} ${className}`}
    >
      {icon && <span className="btn-icon">{icon}</span>}
      {children}
    </button>
  );
}

export function IconButton({
  icon,
  title,
  onClick,
  active,
  disabled,
  className = '',
  size = 30,
}: {
  icon: ReactNode;
  title: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  className?: string;
  size?: number;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      style={{ width: size, height: size }}
      className={`icon-btn ${active ? 'icon-btn-active' : ''} ${className}`}
    >
      {icon}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

export function PanelSection({
  title,
  icon,
  children,
  defaultOpen = true,
  actions,
  dense,
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  actions?: ReactNode;
  dense?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-line/80">
      <div className={`flex items-center justify-between gap-2 px-3 ${dense ? 'h-8' : 'h-9'}`}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          <ChevronDown
            size={13}
            className={`shrink-0 text-faint transition-transform duration-150 ${open ? '' : '-rotate-90'}`}
          />
          {icon && <span className="shrink-0 text-faint">{icon}</span>}
          <span className="truncate text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">
            {title}
          </span>
        </button>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
      {open && <div className="px-3 pb-3.5 pt-0.5">{children}</div>}
    </section>
  );
}

export function Field({
  label,
  children,
  hint,
  className = '',
}: {
  label?: string;
  children: ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <label className={`block ${className}`} title={hint}>
      {label && <span className="mb-1 block text-[10.5px] font-medium text-muted">{label}</span>}
      {children}
    </label>
  );
}

export function Row({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`flex items-center gap-2 ${className}`}>{children}</div>;
}

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */

export function Slider({
  label,
  value,
  min,
  max,
  step = 0.01,
  onChange,
  unit = '',
  format,
  defaultValue,
  hint,
  disabled,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  unit?: string;
  format?: (value: number) => string;
  defaultValue?: number;
  hint?: string;
  disabled?: boolean;
}) {
  const display = format ? format(value) : `${Number(value.toFixed(3))}${unit}`;
  return (
    <div className={`group/slider ${disabled ? 'pointer-events-none opacity-40' : ''}`} title={hint}>
      <div className="mb-0.5 flex items-baseline justify-between gap-2">
        <span className="text-[10.5px] font-medium text-muted">{label}</span>
        <span className="font-mono text-[10.5px] tabular-nums text-fg/90">{display}</span>
      </div>
      <input
        className="rng"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => {
          if (defaultValue !== undefined) onChange(defaultValue);
        }}
      />
    </div>
  );
}

export function NumberInput({
  label,
  value,
  onChange,
  min,
  max,
  step = 0.01,
  suffix,
  className = '',
  compact,
}: {
  label?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  className?: string;
  compact?: boolean;
}) {
  const [text, setText] = useState(String(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(String(Number(value.toFixed(4))));
  }, [value]);
  const commit = (raw: string) => {
    const n = Number(raw);
    if (!Number.isFinite(n)) {
      setText(String(value));
      return;
    }
    let v = n;
    if (min !== undefined) v = Math.max(min, v);
    if (max !== undefined) v = Math.min(max, v);
    onChange(v);
    setText(String(Number(v.toFixed(4))));
  };
  return (
    <div className={className}>
      {label && <span className="mb-1 block text-[10.5px] font-medium text-muted">{label}</span>}
      <div className="num-wrap">
        <input
          className={`num ${compact ? 'h-6' : 'h-7'}`}
          type="number"
          value={text}
          step={step}
          min={min}
          max={max}
          onFocus={() => (focused.current = true)}
          onChange={(e) => {
            setText(e.target.value);
            const n = Number(e.target.value);
            if (Number.isFinite(n) && e.target.value !== '' && e.target.value !== '-') {
              let v = n;
              if (min !== undefined) v = Math.max(min, v);
              if (max !== undefined) v = Math.min(max, v);
              onChange(v);
            }
          }}
          onBlur={(e) => {
            focused.current = false;
            commit(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
        />
        {suffix && <span className="num-suffix">{suffix}</span>}
      </div>
    </div>
  );
}

export function Select<T extends string>({
  value,
  onChange,
  options,
  label,
  className = '',
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  label?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      {label && <span className="mb-1 block text-[10.5px] font-medium text-muted">{label}</span>}
      <div className="relative">
        <select className="select" value={value} onChange={(e) => onChange(e.target.value as T)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown size={12} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-faint" />
      </div>
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      title={hint}
      className="flex w-full items-center justify-between gap-3 py-0.5 text-left"
    >
      <span className="text-[11px] text-fg/90">{label}</span>
      <span className={`switch ${checked ? 'switch-on' : ''}`} aria-hidden>
        <span className="switch-dot" />
      </span>
    </button>
  );
}

export function ColorField({
  label,
  value,
  onChange,
  compact,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  const id = useId();
  return (
    <div>
      {label && <span className="mb-1 block text-[10.5px] font-medium text-muted">{label}</span>}
      <div className={`flex items-center gap-1.5 ${compact ? '' : 'w-full'}`}>
        <div className="relative h-6 w-7 shrink-0 overflow-hidden rounded border border-line-2">
          <input
            id={id}
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff'}
            onChange={(e) => onChange(e.target.value)}
            className="absolute -left-1 -top-1 h-9 w-10 cursor-pointer border-0 bg-transparent p-0"
            aria-label={label ?? 'Color'}
          />
        </div>
        <input
          className="hex"
          value={value}
          spellCheck={false}
          onChange={(e) => {
            const next = e.target.value;
            onChange(next.startsWith('#') ? next : `#${next}`);
          }}
          onBlur={(e) => {
            if (!/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(value);
          }}
        />
      </div>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  size = 'md',
}: {
  value: T;
  options: { value: T; label: ReactNode; title?: string }[];
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
}) {
  return (
    <div className={`seg ${size === 'sm' ? 'seg-sm' : ''}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          title={option.title}
          onClick={() => onChange(option.value)}
          className={`seg-item ${value === option.value ? 'seg-item-active' : ''}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modal & misc                                                        */
/* ------------------------------------------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  children,
  footer,
  width = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${width}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5">
          <div className="flex min-w-0 items-start gap-3">
            {icon && <div className="modal-icon">{icon}</div>}
            <div className="min-w-0">
              <h2 className="truncate text-[13.5px] font-semibold tracking-tight text-fg">{title}</h2>
              {subtitle && <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{subtitle}</p>}
            </div>
          </div>
          <IconButton icon={<X size={15} />} title="Cerrar" onClick={onClose} />
        </div>
        <div className="max-h-[calc(100vh-160px)] overflow-y-auto scroll-thin">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}

export function EmptyHint({ children }: { children: ReactNode }) {
  return <p className="px-1 py-2 text-[11px] leading-relaxed text-faint">{children}</p>;
}

export function Chip({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'accent' | 'success' | 'danger' | 'warning';
  className?: string;
}) {
  const tones = {
    neutral: 'chip-neutral',
    accent: 'chip-accent',
    success: 'chip-success',
    danger: 'chip-danger',
    warning: 'chip-warning',
  } as const;
  return <span className={`chip ${tones[tone]} ${className}`}>{children}</span>;
}
