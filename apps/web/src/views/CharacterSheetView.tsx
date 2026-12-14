import { useId, useState } from 'react';
import { ArrowUpCircle, BedDouble, Coffee, Dices, HeartPulse, PencilLine } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { DetailList } from '../components/DetailList';
import { RollResult } from '../components/RollResult';
import type {
  FullSheet,
  PartySheet,
  SheetHitPoints,
  SheetStat,
} from '../viewModels/characterSheet';
import { useCharacterSheet, type CharacterSheetScreenState } from '../viewModels/useCharacterSheet';
import { HitPointsDialog, LongRestDialog, ShortRestDialog } from './character/SheetDialogs';
import styles from './CharacterSheetView.module.css';

type OpenDialog = 'short-rest' | 'long-rest' | 'hit-points' | null;

function hitPointsPercent({ current, max }: SheetHitPoints): number {
  return max <= 0 ? 0 : Math.min(100, Math.max(0, Math.round((current / max) * 100)));
}

export function CharacterSheetView() {
  const state = useCharacterSheet();
  const { sheet, isLoading, error, retry } = state;

  return (
    <div className={`page ${styles.page}`}>
      {isLoading ? (
        <>
          <h1 tabIndex={-1}>Fiche de personnage</h1>
          <p className="note">Chargement de la fiche…</p>
        </>
      ) : error !== null || sheet === null ? (
        <>
          <h1 tabIndex={-1}>Fiche de personnage</h1>
          <div className={`error-alert ${styles.alert}`}>
            <p role="alert">{error}</p>
            <Button variant="secondary" onClick={retry}>
              Réessayer
            </Button>
          </div>
        </>
      ) : sheet.viewer === 'party' ? (
        <PartySheetView sheet={sheet} />
      ) : (
        <FullSheetView sheet={sheet} state={state} />
      )}
    </div>
  );
}

function PartySheetView({ sheet }: { sheet: PartySheet }) {
  return (
    <>
      <div className={`card ${styles.header}`}>
        <Avatar name={sheet.name} tone="ally" size="large" />
        <div className={styles.identity}>
          <h1 className={styles.name} tabIndex={-1}>
            {sheet.name}
          </h1>
          <p className={styles.summary}>{sheet.summary}</p>
          <p className="note">Joué par {sheet.owner}</p>
        </div>
      </div>
      <section className="card stack" aria-labelledby="party-state-title">
        <h2 id="party-state-title">État</h2>
        <p>{sheet.hitPoints.label}</p>
        {sheet.conditions.length === 0 ? (
          <p className="note">Aucun état visible.</p>
        ) : (
          <ul>
            {sheet.conditions.map((condition) => (
              <li key={condition}>{condition}</li>
            ))}
          </ul>
        )}
        <p className="note">Seul le propriétaire et le MJ voient la fiche complète.</p>
      </section>
    </>
  );
}

function FullSheetView({ sheet, state }: { sheet: FullSheet; state: CharacterSheetScreenState }) {
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const ids = {
    combat: useId(),
    abilities: useId(),
    skills: useId(),
    spells: useId(),
    features: useId(),
    proficiencies: useId(),
    inventory: useId(),
    notes: useId(),
  };

  return (
    <>
      <div className={`card ${styles.header}`}>
        <Avatar name={sheet.name} tone="ally" size="large" className={styles.avatar} />
        <div className={styles.identity}>
          <div className={styles.nameRow}>
            <h1 className={styles.name} tabIndex={-1}>
              {sheet.name}
            </h1>
            {sheet.isDraft ? <p className="badge badge--warning">Brouillon</p> : null}
          </div>
          <p className={styles.summary}>{sheet.summary}</p>
          <DetailList details={sheet.identity} />
        </div>
        <div className={styles.headerActions}>
          {state.creationPath === null ? null : (
            <a className="button button--primary" href={state.creationPath}>
              <PencilLine className="button__icon" aria-hidden="true" />
              Reprendre la création
            </a>
          )}
          {state.levelUpPath === null ? null : (
            <a className="button button--secondary" href={state.levelUpPath}>
              <ArrowUpCircle className="button__icon" aria-hidden="true" />
              Monter de niveau
            </a>
          )}
        </div>
      </div>

      <section className={`card ${styles.abilities}`} aria-labelledby={ids.abilities}>
        <h2 id={ids.abilities} className="section-title">
          Caractéristiques
        </h2>
        {sheet.abilities.length === 0 ? (
          <p className="note">Caractéristiques à déterminer pendant la création.</p>
        ) : (
          <ul className={styles.abilityList}>
            {sheet.abilities.map((ability) => (
              <li key={ability.code} className={styles.ability}>
                <span className={styles.abilityName}>
                  {ability.label}{' '}
                  <span className={styles.abilityCode}>({ability.abbreviation})</span>
                </span>
                <span className={styles.abilityModifier}>
                  <span className="visually-hidden">modificateur </span>
                  {ability.modifier}
                </span>
                <span className={styles.abilityScore}>
                  <span className="visually-hidden">valeur </span>
                  {ability.score}
                </span>
                <span className={styles.abilitySave}>
                  <span aria-hidden="true" className={styles.abilitySaveLabel}>
                    Sauvegarde
                  </span>
                  {state.canRoll ? (
                    <Button
                      variant="ghost"
                      icon={Dices}
                      className={styles.saveButton}
                      isLoading={state.rollingKey === `save-${ability.code}`}
                      onClick={() => state.roll({ type: 'save', key: ability.code })}
                    >
                      {ability.save}
                      <span className="visually-hidden">
                        , sauvegarde de {ability.label}
                        {ability.saveProficient ? ', maîtrisée' : ''}, lancer
                      </span>
                    </Button>
                  ) : (
                    <span className={styles.saveValue}>
                      <span className="visually-hidden">sauvegarde </span>
                      {ability.save}
                    </span>
                  )}
                </span>
                {ability.saveProficient ? (
                  <span className={styles.proficient} aria-hidden={state.canRoll}>
                    Maîtrise
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={styles.layout}>
        <section className={`card stack ${styles.combat}`} aria-labelledby={ids.combat}>
          <h2 id={ids.combat} className="card__title">
            Combat
          </h2>
          {sheet.hitPoints === null ? (
            <p className="note">
              Les PV seront calculés une fois la classe et les caractéristiques choisies.
            </p>
          ) : (
            <div className={styles.hitPointsBlock}>
              <p className={styles.hitPoints}>
                <span className={styles.hitPointsValue}>
                  {sheet.hitPoints.current}
                  <span className={styles.hitPointsMax}> / {sheet.hitPoints.max}</span>
                </span>
                <span className="visually-hidden">{sheet.hitPoints.label}</span>
                <span aria-hidden="true" className={styles.hitPointsLabel}>
                  PV
                  {sheet.hitPoints.temporary > 0
                    ? ` · ${sheet.hitPoints.temporary} temporaires`
                    : ''}
                </span>
              </p>
              <span className={styles.hitPointsBar} aria-hidden="true">
                <span
                  className={styles.hitPointsFill}
                  style={{ width: `${hitPointsPercent(sheet.hitPoints)}%` }}
                />
              </span>
            </div>
          )}
          <ul className={styles.stats}>
            {sheet.combat.map((stat) => (
              <StatItem key={stat.key} stat={stat} />
            ))}
          </ul>
          <DetailList
            details={[
              { term: 'Dés de vie', value: sheet.hitDice ?? '—' },
              { term: 'Jets contre la mort', value: sheet.deathSaves },
            ]}
          />
          <h3 className={styles.subTitle}>États et effets</h3>
          {sheet.effects.length === 0 ? (
            <p className="note">Aucun effet actif.</p>
          ) : (
            <ul className={styles.effects}>
              {sheet.effects.map((effect) => (
                <li key={effect.id} className={styles.effect}>
                  <span className={styles.effectName}>{effect.name}</span>
                  <span className="note">{effect.duration}</span>
                  {effect.description === null ? null : (
                    <span className="note">{effect.description}</span>
                  )}
                  {effect.hiddenFromPlayers ? (
                    <span className="badge badge--danger">Caché aux joueurs</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {state.canRest ? (
            <div className={`form-actions ${styles.combatActions}`}>
              <Button variant="secondary" icon={HeartPulse} onClick={() => setDialog('hit-points')}>
                Corriger les PV
              </Button>
              <Button variant="secondary" icon={Coffee} onClick={() => setDialog('short-rest')}>
                Repos court
              </Button>
              <Button variant="secondary" icon={BedDouble} onClick={() => setDialog('long-rest')}>
                Repos long
              </Button>
            </div>
          ) : null}
          {state.restSummary === null ? null : <p className="note">{state.restSummary}</p>}
        </section>

        <section className={`card stack ${styles.skills}`} aria-labelledby={ids.skills}>
          <h2 id={ids.skills} className="card__title">
            Compétences
          </h2>
          {state.canRoll ? <RollVisibility state={state} /> : null}
          {state.rollError === null ? null : (
            <p className="error-alert" role="alert">
              {state.rollError}
            </p>
          )}
          {state.lastRoll === null ? null : (
            <div aria-label="Dernier jet" role="group">
              <RollResult {...state.lastRoll} />
            </div>
          )}
          {sheet.skills.length === 0 ? (
            <p className="note">Compétences à choisir pendant la création.</p>
          ) : (
            <ul className={styles.skillList}>
              {sheet.skills.map((skill) => (
                <li key={skill.id} className={styles.skill}>
                  {state.canRoll ? (
                    <Button
                      variant="ghost"
                      className={styles.skillButton}
                      isLoading={state.rollingKey === `skill-${skill.id}`}
                      onClick={() =>
                        state.roll({ type: 'skill', key: skill.id, label: skill.name })
                      }
                    >
                      <SkillContent {...skill} />
                      <span className="visually-hidden">, lancer le test</span>
                    </Button>
                  ) : (
                    <span className={styles.skillButton}>
                      <SkillContent {...skill} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className={styles.aside}>
          <section className="card stack" aria-labelledby={ids.spells}>
            <h2 id={ids.spells} className="card__title">
              Sorts
            </h2>
            {sheet.spellcasting === null ? (
              <p className="note">Ce personnage ne lance pas de sorts.</p>
            ) : (
              <>
                <DetailList
                  details={[
                    { term: "Caractéristique d'incantation", value: sheet.spellcasting.ability },
                    { term: 'DD des sorts', value: String(sheet.spellcasting.saveDc) },
                    { term: "Bonus d'attaque", value: sheet.spellcasting.attackBonus },
                  ]}
                />
                <h3 className={styles.subTitle}>Emplacements disponibles</h3>
                {sheet.spellcasting.slots.length === 0 ? (
                  <p className="note">Aucun emplacement à ce niveau.</p>
                ) : (
                  <ul className={styles.chips}>
                    {sheet.spellcasting.slots.map((slot) => (
                      <li key={slot.level}>{slot.label}</li>
                    ))}
                  </ul>
                )}
                <h3 className={styles.subTitle}>Sorts connus</h3>
                {sheet.spellcasting.spells.length === 0 ? (
                  <p className="note">Aucun sort choisi.</p>
                ) : (
                  <ul className={styles.plainList}>
                    {sheet.spellcasting.spells.map((spell) => (
                      <li key={spell}>{spell}</li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>

          <section className="card stack" aria-labelledby={ids.features}>
            <h2 id={ids.features} className="card__title">
              Capacités
            </h2>
            {sheet.features.length === 0 ? (
              <p className="note">Aucune capacité pour le moment.</p>
            ) : (
              <ul className={styles.features}>
                {sheet.features.map((feature) => (
                  <li key={feature.id}>
                    <span className={styles.featureName}>{feature.name}</span>{' '}
                    <span className="note">
                      {feature.source}, niveau {feature.level}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card stack" aria-labelledby={ids.proficiencies}>
            <h2 id={ids.proficiencies} className="card__title">
              Maîtrises et langues
            </h2>
            <DetailList details={sheet.proficiencies} />
          </section>
        </div>

        <section className={`card stack ${styles.inventory}`} aria-labelledby={ids.inventory}>
          <h2 id={ids.inventory} className="card__title">
            Inventaire
          </h2>
          {sheet.inventory.length === 0 ? (
            <p className="note">Inventaire vide.</p>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Objet</th>
                    <th scope="col">Quantité</th>
                    <th scope="col">Équipé</th>
                    <th scope="col">Poids</th>
                  </tr>
                </thead>
                <tbody>
                  {sheet.inventory.map((item) => (
                    <tr key={item.id}>
                      <th scope="row">{item.name}</th>
                      <td>{item.quantity}</td>
                      <td>{item.equipped ? 'Oui' : 'Non'}</td>
                      <td>{item.weight}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className={styles.inventoryFooter}>
            {sheet.carry === null ? null : (
              <p>
                <span className={styles.featureName}>Poids porté :</span> {sheet.carry}
              </p>
            )}
            <h3 className="visually-hidden">Argent</h3>
            <ul className={styles.coins}>
              {sheet.currency.map((coin) => (
                <li key={coin.code} className={styles.coin}>
                  <span className={styles.coinAmount}>{coin.amount}</span>{' '}
                  <abbr title={coin.label}>{coin.abbreviation}</abbr>
                  <span className="visually-hidden"> ({coin.label})</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {sheet.notes === null ? null : (
          <section className={`card stack ${styles.notesCard}`} aria-labelledby={ids.notes}>
            <h2 id={ids.notes} className="card__title">
              Notes
            </h2>
            {sheet.notes === '' ? (
              <p className="note">Aucune note.</p>
            ) : (
              <p className={styles.notes}>{sheet.notes}</p>
            )}
            <p className="note">Vos notes ne sont jamais montrées au MJ ni aux autres joueurs.</p>
          </section>
        )}
      </div>

      {dialog === 'short-rest' ? (
        <ShortRestDialog
          hitDiceRemaining={sheet.hitDiceRemaining}
          hitDiceLabel={sheet.hitDice ?? '—'}
          error={state.restError}
          isPending={state.isResting}
          onClose={() => setDialog(null)}
          onRest={(hitDice) => {
            void state.shortRest(hitDice).then((done) => {
              if (done) setDialog(null);
            });
          }}
        />
      ) : null}
      {dialog === 'long-rest' ? (
        <LongRestDialog
          error={state.restError}
          isPending={state.isResting}
          onClose={() => setDialog(null)}
          onRest={() => {
            void state.longRest().then((done) => {
              if (done) setDialog(null);
            });
          }}
        />
      ) : null}
      {dialog === 'hit-points' && sheet.hitPoints !== null ? (
        <HitPointsDialog
          hitPointsLabel={sheet.hitPoints.label}
          error={state.adjustError}
          isPending={state.isAdjusting}
          onClose={() => setDialog(null)}
          onAdjust={(kind, amount) => {
            void state.adjustHitPoints(kind, amount).then((done) => {
              if (done) setDialog(null);
            });
          }}
        />
      ) : null}
    </>
  );
}

function StatItem({ stat }: { stat: SheetStat }) {
  return (
    <li className={styles.stat}>
      <span className={styles.statLabel}>{stat.label}</span>
      <span className={styles.statValue}>{stat.value}</span>
      {stat.breakdown === null ? null : (
        <details className={`calculation ${styles.calculation}`}>
          <summary>
            Détail<span className="visually-hidden"> du calcul : {stat.label}</span>
          </summary>
          <p>{stat.breakdown}</p>
        </details>
      )}
    </li>
  );
}

function SkillContent({
  name,
  ability,
  modifier,
  proficient,
}: {
  name: string;
  ability: string;
  modifier: string;
  proficient: boolean;
}) {
  return (
    <>
      <span className={styles.skillName}>{name}</span>
      <span className="visually-hidden">,</span>{' '}
      <span className={styles.skillAbility}>{ability}</span>
      <span className="visually-hidden">,</span>{' '}
      <span className={styles.skillModifier}>{modifier}</span>
      {proficient ? (
        <>
          <span className="visually-hidden">,</span>{' '}
          <span className={styles.proficient}>Maîtrise</span>
        </>
      ) : null}
    </>
  );
}

function RollVisibility({ state }: { state: CharacterSheetScreenState }) {
  const name = useId();
  return (
    <fieldset className="choice-group">
      <legend className="choice-group__legend">Visibilité des jets</legend>
      <div className="choice-group__options">
        {state.visibilityOptions.map((option) => (
          <label key={option.value} className="choice-group__option">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={state.rollVisibility === option.value}
              onChange={() => state.setRollVisibility(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
