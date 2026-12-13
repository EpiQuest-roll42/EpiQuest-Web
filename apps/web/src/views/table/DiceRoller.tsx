import { Dices, X } from 'lucide-react';
import { useId } from 'react';
import { Button } from '../../components/Button';
import { Form } from '../../components/Form';
import { RollResult } from '../../components/RollResult';
import { TextField } from '../../components/TextField';
import { QUICK_DICE, type TableDiceState } from '../../viewModels/useTableDice';
import styles from './Table.module.css';

export function DiceRoller({ dice }: { dice: TableDiceState }) {
  const titleId = useId();
  const visibilityName = useId();

  return (
    <section className={`card stack ${styles.panel}`} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.panelTitle}>
        Lancer des dés
      </h2>
      <Form className="stack" onSubmit={dice.roll}>
        <TextField
          label="Expression"
          value={dice.expression}
          onChange={dice.setExpression}
          help="Par exemple 1d20+5, 2d6 ou 4d6kh3, ou composez-la avec les dés ci-dessous. Le serveur lance les dés."
          error={dice.error}
          autoComplete="off"
          spellCheck={false}
        />
        <div className={styles.quickDice} role="group" aria-label="Ajouter un dé à l'expression">
          {QUICK_DICE.map((sides) => (
            <Button
              key={sides}
              variant="secondary"
              className={styles.quickDie}
              onClick={() => dice.addDie(sides)}
            >
              d{sides}
            </Button>
          ))}
          <Button variant="ghost" icon={X} onClick={dice.clearExpression}>
            Effacer
          </Button>
        </div>
        <fieldset className="choice-group">
          <legend className="choice-group__legend">Visibilité</legend>
          <div className="choice-group__options">
            {dice.visibilityOptions.map((option) => (
              <label key={option.value} className="choice-group__option">
                <input
                  type="radio"
                  name={visibilityName}
                  value={option.value}
                  checked={dice.visibility === option.value}
                  onChange={() => dice.setVisibility(option.value)}
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Button type="submit" icon={Dices} isLoading={dice.isRolling}>
          Lancer
        </Button>
      </Form>
      {dice.lastRoll === null ? null : (
        <div role="group" aria-label="Dernier jet">
          <RollResult
            title={dice.lastRoll.title}
            expression={dice.lastRoll.expression}
            detail={dice.lastRoll.detail}
            total={dice.lastRoll.total}
            visibilityLabel={dice.lastRoll.visibilityLabel}
          />
        </div>
      )}
    </section>
  );
}
