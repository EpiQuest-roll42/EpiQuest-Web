import type { LucideIcon } from 'lucide-react';
import type { ReactNode, Ref } from 'react';

export interface PageHeaderProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
}

export function PageHeader({
  title,
  eyebrow,
  description,
  icon: Icon,
  actions,
  headingRef,
}: PageHeaderProps) {
  return (
    <div className="page-header">
      <div className="page-header__lead">
        {Icon === undefined ? null : (
          <span className="page-header__icon" aria-hidden="true">
            <Icon />
          </span>
        )}
        <div className="page-header__text">
          {eyebrow === undefined ? null : <p className="page-header__eyebrow">{eyebrow}</p>}
          <h1 ref={headingRef} className="page-header__title" tabIndex={-1}>
            {title}
          </h1>
          {description === undefined ? null : (
            <p className="page-header__description">{description}</p>
          )}
        </div>
      </div>
      {actions === undefined ? null : <div className="page-header__actions">{actions}</div>}
    </div>
  );
}
