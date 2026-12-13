import { useId } from 'react';
import { useDiceAnimationSetting } from '../../viewModels/useDiceAnimationSetting';
import styles from '../SettingsView.module.css';

export function DiceAnimationSetting() {
  const { enabled, systemReducesMotion, setEnabled } = useDiceAnimationSetting();
  const titleId = useId();
  const helpId = useId();

  return (
    <section className="stack" aria-labelledby={titleId}>
      <h3 id={titleId} className={styles.subtitle}>
        Dés
      </h3>
      <label className={`choice-group__option ${styles.toggle}`}>
        <input
          type="checkbox"
          checked={enabled}
          aria-describedby={helpId}
          onChange={(event) => setEnabled(event.target.checked)}
        />
        Faire rouler les dés en 3D à chaque jet
      </label>
      <p id={helpId} className="note">
        {systemReducesMotion
          ? "Votre appareil demande moins d'animations : les dés ne roulent pas, quel que soit ce réglage. Le résultat reste toujours écrit."
          : 'Le résultat reste toujours écrit et annoncé. Une touche ou un clic fait disparaître les dés.'}
      </p>
    </section>
  );
}
