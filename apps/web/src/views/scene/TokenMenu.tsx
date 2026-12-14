import { useEffect, useId, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import type { TokenCommand, TokenMenuView } from '../../viewModels/tokenMenu';

export interface TokenMenuProps {
  menu: TokenMenuView;
  position: CSSProperties;
  onCommand: (command: TokenCommand) => void;
  onClose: (returnFocus: boolean) => void;
}

export function TokenMenu({ menu, position, onCommand, onClose }: TokenMenuProps) {
  const ids = { title: useId(), note: useId() };
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, []);

  useEffect(() => {
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        containerRef.current !== null &&
        !containerRef.current.contains(event.target)
      ) {
        onClose(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer);
  }, [onClose]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const index = items.findIndex((item) => item === document.activeElement);
    const focusAt = (next: number) => items[(next + items.length) % items.length]?.focus();
    switch (event.key) {
      case 'ArrowDown':
        focusAt(index + 1);
        break;
      case 'ArrowUp':
        focusAt(index - 1);
        break;
      case 'Home':
        focusAt(0);
        break;
      case 'End':
        focusAt(items.length - 1);
        break;
      case 'Escape':
      case 'Tab':
        onClose(true);
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div ref={containerRef} className="token-menu" style={position} onKeyDown={handleKeyDown}>
      <p id={ids.title} className="token-menu__title">
        {menu.title}
      </p>
      {menu.note === null ? null : (
        <p id={ids.note} className="token-menu__note">
          {menu.note}
        </p>
      )}
      <div
        ref={menuRef}
        role="menu"
        aria-labelledby={ids.title}
        aria-describedby={menu.note === null ? undefined : ids.note}
        className="token-menu__list"
      >
        {menu.groups.map((group) => (
          <div key={group.label} role="group" aria-label={group.label}>
            <p className="token-menu__group" aria-hidden="true">
              {group.label}
            </p>
            {group.items.map((item) => {
              const detailId = `${ids.title}-${item.id}`;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  className="token-menu__item"
                  aria-disabled={item.disabled || undefined}
                  aria-describedby={item.description === null ? undefined : detailId}
                  onClick={() => {
                    if (!item.disabled) {
                      onCommand(item.command);
                    }
                  }}
                >
                  <span className="token-menu__label">{item.label}</span>
                  {item.description === null ? null : (
                    <span id={detailId} className="token-menu__detail" aria-hidden="true">
                      {item.description}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
