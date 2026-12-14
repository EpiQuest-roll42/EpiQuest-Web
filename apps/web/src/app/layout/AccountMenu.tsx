import { ChevronDown, Info, Settings, UserRound } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FocusEvent } from 'react';
import { NavLink } from 'react-router';
import { Avatar } from '../../components/Avatar';
import styles from './AppLayout.module.css';

const ACCOUNT_LINKS = [
  { to: '/profil', label: 'Profil', icon: UserRound },
  { to: '/parametres', label: 'Paramètres', icon: Settings },
  { to: '/a-propos', label: 'À propos', icon: Info },
] as const;

export interface AccountMenuProps {
  username: string;
}

export function AccountMenu({ username }: AccountMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function closeOnOutsidePointer(event: PointerEvent) {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  function closeWhenFocusLeaves(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget;
    if (next instanceof Node && !event.currentTarget.contains(next)) {
      setIsOpen(false);
    }
  }

  return (
    <div ref={containerRef} className={styles.account} onBlur={closeWhenFocusLeaves}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.accountButton}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((open) => !open)}
      >
        <Avatar name={username} size="small" />
        <span className="visually-hidden">Menu du compte</span>{' '}
        <span className={styles.accountName}>{username}</span>
        <ChevronDown className={styles.accountChevron} aria-hidden="true" size="1em" />
      </button>

      <ul id={panelId} className={styles.accountPanel} hidden={!isOpen}>
        {ACCOUNT_LINKS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink to={to} className={styles.accountLink} onClick={() => setIsOpen(false)}>
              <Icon className={styles.accountLinkIcon} aria-hidden="true" size="1.25em" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
