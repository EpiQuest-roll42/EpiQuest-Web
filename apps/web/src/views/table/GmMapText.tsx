import { useId } from 'react';
import { SelectField } from '../../components/SelectField';
import { useGmMapText } from '../../viewModels/useGmMapText';

export function GmMapText() {
  const state = useGmMapText();
  const ids = {
    tokens: useId(),
    areas: useId(),
    doors: useId(),
    templates: useId(),
    events: useId(),
  };

  return (
    <div className="stack">
      <h3 id={ids.tokens}>Pions</h3>
      <SelectField
        label="Pion choisi"
        value={state.selectedTokenId}
        options={state.tokenOptions}
        onChange={state.selectToken}
        help="Les distances sont données depuis ce pion."
      />
      <ul aria-labelledby={ids.tokens}>
        {state.tokens.map((token) => (
          <li key={token.id}>
            {token.name}, case {token.cell}
            {token.distance === null ? null : ` : à ${token.distance}`}
          </li>
        ))}
      </ul>

      <h3 id={ids.areas}>Zones</h3>
      {state.areas.length === 0 ? (
        <p className="note">Aucune zone.</p>
      ) : (
        <ul aria-labelledby={ids.areas}>
          {state.areas.map((area) => (
            <li key={area}>{area}</li>
          ))}
        </ul>
      )}

      <h3 id={ids.doors}>Portes</h3>
      {state.doors.length === 0 ? (
        <p className="note">Aucune porte.</p>
      ) : (
        <ul aria-labelledby={ids.doors}>
          {state.doors.map((door, index) => (
            <li key={index}>{door}</li>
          ))}
        </ul>
      )}

      <h3>Brouillard</h3>
      <p>{state.fog}</p>

      <h3 id={ids.templates}>Gabarits</h3>
      {state.templates.length === 0 ? (
        <p className="note">Aucun gabarit.</p>
      ) : (
        <ul aria-labelledby={ids.templates}>
          {state.templates.map((template, index) => (
            <li key={index}>{template}</li>
          ))}
        </ul>
      )}

      <h3 id={ids.events}>Derniers événements</h3>
      {state.events.length === 0 ? (
        <p className="note">Aucun déplacement ni porte ouverte pour le moment.</p>
      ) : (
        <ol aria-labelledby={ids.events}>
          {state.events.map((event) => (
            <li key={event.key}>
              <time dateTime={event.dateTime}>{event.time}</time> {event.text}
              {event.gmOnly ? (
                <>
                  {' '}
                  <span className="badge badge--warning">MJ seulement</span>
                </>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
