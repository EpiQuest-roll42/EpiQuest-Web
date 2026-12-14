import { Check, Circle } from 'lucide-react';
import type { PasswordStrength } from '../viewModels/passwordStrength';
import styles from './RegisterView.module.css';

const STRENGTH_SEGMENTS = [1, 2, 3, 4] as const;

export function PasswordStrengthMeter({
  strength: passwordStrength,
  strengthId,
  requirementsId,
}: {
  strength: PasswordStrength;
  strengthId: string;
  requirementsId: string;
}) {
  return (
    <>
      <div className={styles.strength} data-level={passwordStrength.level}>
        <div className={styles.strengthBar} aria-hidden="true">
          {STRENGTH_SEGMENTS.map((segment) => (
            <span
              key={segment}
              className={
                segment <= passwordStrength.level
                  ? `${styles.strengthSegment} ${styles.strengthSegmentFilled}`
                  : styles.strengthSegment
              }
            />
          ))}
        </div>
        <p id={strengthId} className={styles.strengthLabel} aria-live="polite">
          {passwordStrength.label !== null && (
            <>
              <span className="visually-hidden">Robustesse du mot de passe : </span>
              {passwordStrength.label}
            </>
          )}
        </p>
      </div>

      <ul id={requirementsId} className={styles.requirements}>
        {passwordStrength.requirements.map((requirement) => (
          <li
            key={requirement.label}
            className={
              requirement.isMet
                ? `${styles.requirement} ${styles.requirementMet}`
                : styles.requirement
            }
          >
            {requirement.isMet ? (
              <Check className={styles.requirementIcon} aria-hidden="true" />
            ) : (
              <Circle className={styles.requirementIcon} aria-hidden="true" />
            )}
            {requirement.label} ({requirement.isMet ? 'validé' : 'manquant'})
          </li>
        ))}
      </ul>
    </>
  );
}
