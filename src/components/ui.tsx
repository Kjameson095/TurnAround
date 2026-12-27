import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X, type LucideIcon } from 'lucide-react';
import type { Airline } from '../types';
import { airlineLogoPath } from '../data/airlines';
import { clamp, gradeClass } from '../lib/aviation';
import { t } from '../lib/i18n';

export function BrandMark({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <span className={`brand ${light ? 'brand--light' : ''}`}>
      <span className="brand__mark" aria-hidden="true">
        <img src="/logo.svg" alt="" draggable={false} />
      </span>
      <span className="brand__text">
        <span className="brand__name">TurnAround</span>
        {!compact && <span className="brand__tag">{t('common.appTagline')}</span>}
      </span>
    </span>
  );
}

export function AirlineMark({
  airline,
  size = 'md',
  className = '',
}: {
  airline: Airline;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const [failedId, setFailedId] = useState<string | null>(null);
  const style = {
    '--mark-bg': airline.brand,
    '--mark-accent': airline.accent,
    '--mark-ink': airline.brandInk,
  } as CSSProperties;
  const logoFailed = failedId === airline.id;
  return (
    <span
      className={`airline-mark airline-mark--${size} ${logoFailed ? 'airline-mark--fallback' : `airline-mark--logo${airline.logoBleed ? ' airline-mark--bleed' : ''}`} ${className}`}
      style={style}
      aria-hidden="true"
      title={airline.name}
    >
      {logoFailed ? (
        <>
          <span className="airline-mark__code">{airline.iata || airline.icao || airline.id.slice(0, 2).toUpperCase()}</span>
          <span className="airline-mark__stripe" />
        </>
      ) : (
        <img
          className="airline-mark__logo"
          src={airlineLogoPath(airline)}
          alt=""
          draggable={false}
          onError={() => setFailedId(airline.id)}
        />
      )}
    </span>
  );
}

export function GradeBadge({
  grade,
  overall,
  size = 'md',
}: {
  grade: string;
  overall: number;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <span
      className={`grade-badge grade-badge--${gradeClass(overall)} grade-badge--${size}`}
      aria-label={t('common.landingGrade', { grade, overall })}
    >
      {grade}
    </span>
  );
}

export function ProgressRing({
  value,
  size = 116,
  stroke = 9,
  tone = 'brand',
  children,
  ariaLabel,
}: {
  value: number;
  size?: number;
  stroke?: number;
  tone?: 'brand' | 'good' | 'ink' | 'warn' | 'bad';
  children?: ReactNode;
  ariaLabel?: string;
}) {
  const pct = clamp(value, 0, 100);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (pct / 100) * circumference;
  return (
    <span className={`ring ring--${tone}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={ariaLabel ?? `${Math.round(pct)}%`}>
        <circle className="ring__track" cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} />
        <circle
          className="ring__fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {children && <span className="ring__center">{children}</span>}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  kicker,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  kicker?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`modal-card modal-card--${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
      >
        {(title || kicker) && (
          <div className="modal-head">
            <div>
              {kicker && <div className="eyebrow">{kicker}</div>}
              {title && (
                <h2 id={titleId} className="modal-title">
                  {title}
                </h2>
              )}
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.closeDialog')}>
              <X size={18} />
            </button>
          </div>
        )}
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function PageHeader({
  kicker,
  title,
  subtitle,
  actions,
}: {
  kicker: string;
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-head page-enter">
      <div className="page-head__copy">
        <div className="eyebrow">
          <span className="eyebrow__tick" aria-hidden="true" />
          {kicker}
        </div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-sub">{subtitle}</p>}
      </div>
      {actions && <div className="page-head__actions">{actions}</div>}
    </header>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
  tone = 'neutral',
}: {
  icon: LucideIcon;
  title: string;
  text: ReactNode;
  action?: ReactNode;
  tone?: 'neutral' | 'brand';
}) {
  return (
    <div className={`empty-state empty-state--${tone}`}>
      <span className="empty-state__icon" aria-hidden="true">
        <Icon size={24} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}

export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'brand' | 'ink' | 'outline' }) {
  return <span className={`tag tag--${tone}`}>{children}</span>;
}
