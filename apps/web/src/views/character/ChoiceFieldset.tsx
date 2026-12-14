import { useId } from 'react';
import type { CreationChoiceGroup } from '../../viewModels/useCharacterCreation';
import styles from '../CharacterCreationView.module.css';

export function ChoiceFieldset({
  group,
  onChoose,
}: {
  group: CreationChoiceGroup;
  onChoose: (groupId: string, optionId: string) => void;
}) {
  const remainingId = useId();
  return (
    <fieldset className="choice-group" aria-describedby={remainingId}>
      <legend className="choice-group__legend">{group.legend}</legend>
      <p id={remainingId} className={styles.remaining}>
        {group.remaining}
      </p>
      <div className={styles.options}>
        {group.options.map((option) => (
          <label key={option.id} className={`choice-group__option ${styles.option}`}>
            <input
              type={group.multiple ? 'checkbox' : 'radio'}
              name={group.id}
              value={option.id}
              checked={option.selected}
              disabled={option.disabled}
              onChange={() => onChoose(group.id, option.id)}
            />
            <span className={styles.optionText}>
              <span className={styles.optionLabel}>{option.label}</span>
              {option.detail === null ? null : (
                <>
                  <span className="visually-hidden">,</span>{' '}
                  <span className={styles.optionDetail}>{option.detail}</span>
                </>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
