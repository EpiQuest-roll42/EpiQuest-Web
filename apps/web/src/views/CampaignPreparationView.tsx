import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '../components/Button';
import { FormDialog } from '../components/FormDialog';
import { SelectField } from '../components/SelectField';
import { TextAreaField } from '../components/TextAreaField';
import { TextField } from '../components/TextField';
import {
  useCampaignPreparation,
  type CampaignPreparationState,
  type RecordItem,
  type RecordSectionState,
  type SaveResult,
} from '../viewModels/useCampaignPreparation';
import styles from './CampaignPreparationView.module.css';
import { PageHeader } from './PageHeader';
import { EncountersSection } from './preparation/EncountersSection';
import { MapsSection } from './preparation/MapsSection';
import { PlayersSection } from './preparation/PlayersSection';
import { groupNavItems, SECTION_ICONS } from './preparation/sections';
import { SessionControls } from './preparation/SessionControls';
import { SettingsSection } from './preparation/SettingsSection';
import { SceneMap } from './scene/SceneMap';
import { stayInApp } from './stayInApp';

export function CampaignPreparationView() {
  const state = useCampaignPreparation();

  if (state.error !== null || state.isLoading) {
    return (
      <div className={`page ${styles.page}`}>
        <h1 tabIndex={-1}>Préparation</h1>
        {state.error === null ? (
          <p className="note">Chargement de la préparation…</p>
        ) : (
          <div className="error-alert">
            <p role="alert">{state.error}</p>
            <Button variant="secondary" onClick={state.retry}>
              Réessayer
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`page ${styles.page}`}>
      <PageHeader
        icon={SECTION_ICONS[state.current.slug]}
        eyebrow={`Préparation de ${state.campaignName}`}
        title={`Préparation : ${state.current.title}`}
        actions={<SessionControls />}
      />

      <div className={styles.layout}>
        <nav className={`card ${styles.nav}`} aria-label="Sections de la préparation">
          {groupNavItems(state.nav).map((group) => (
            <NavGroup key={group.title} title={group.title}>
              {group.items.map((item) => {
                const Icon = SECTION_ICONS[item.slug];
                return (
                  <li key={item.slug}>
                    <a
                      className={styles.navLink}
                      href={item.path}
                      aria-current={item.isCurrent ? 'page' : undefined}
                      onClick={(event) => stayInApp(event, () => state.goToSection(item.slug))}
                    >
                      <Icon className={styles.navIcon} aria-hidden="true" />
                      <span className={styles.navTitle}>{item.title}</span>
                      {item.count === null ? null : (
                        <span className={styles.count}>
                          <span aria-hidden="true">{item.count}</span>
                          <span className="visually-hidden">, {item.count} éléments</span>
                        </span>
                      )}
                    </a>
                  </li>
                );
              })}
            </NavGroup>
          ))}
        </nav>

        <div className={styles.content}>
          {state.current.slug === 'carte' ? <MapSection state={state} /> : null}
          {state.current.slug === 'rencontres' ? <EncountersSection /> : null}
          {state.current.slug === 'joueurs' ? <PlayersSection /> : null}
          {state.current.slug === 'reglages' ? <SettingsSection /> : null}
          {state.section === null ? null : (
            <RecordSection key={state.section.kind} section={state.section} state={state} />
          )}
        </div>
      </div>
    </div>
  );
}

function NavGroup({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <div className={styles.navGroup}>
      <p id={titleId} className={`section-title ${styles.navGroupTitle}`}>
        {title}
      </p>
      <ul className={styles.navList} aria-labelledby={titleId}>
        {children}
      </ul>
    </div>
  );
}

function MapSection({ state }: { state: CampaignPreparationState }) {
  return (
    <>
      <MapsSection />
      {state.map === null ? (
        <section className="card">
          <p className="empty-state">Aucune carte active pour cette campagne.</p>
        </section>
      ) : (
        <div className="card stack">
          <p className="callout">
            <Eye aria-hidden="true" />
            <span>
              Carte affichée à la table. Les cases grisées et les créatures marquées « caché » ne
              sont pas visibles des joueurs.
            </span>
          </p>
          <SceneMap
            map={state.map}
            title={state.mapName === null ? 'Carte active' : `Carte active : ${state.mapName}`}
            textView="details"
          />
        </div>
      )}
    </>
  );
}

type Editing = { item: RecordItem | null } | null;

function RecordSection({
  section,
  state,
}: {
  section: RecordSectionState;
  state: CampaignPreparationState;
}) {
  const titleId = useId();
  const [editing, setEditing] = useState<Editing>(null);
  const [removing, setRemoving] = useState<RecordItem | null>(null);

  return (
    <section className="card stack" aria-labelledby={titleId}>
      <div className="card__header">
        <h2 id={titleId} className="card__title">
          {section.title}
        </h2>
        <Button icon={Plus} onClick={() => setEditing({ item: null })}>
          {section.addLabel}
        </Button>
      </div>
      {section.error !== null ? (
        <p role="alert">{section.error}</p>
      ) : section.isLoading ? (
        <p className="note">Chargement…</p>
      ) : section.items.length === 0 ? (
        <p className="empty-state">{section.emptyText}</p>
      ) : (
        <ul className={styles.items}>
          {section.items.map((item) => (
            <RecordCard
              key={item.id}
              item={item}
              state={state}
              onEdit={() => setEditing({ item })}
              onRemove={() => setRemoving(item)}
            />
          ))}
        </ul>
      )}
      {editing === null ? null : (
        <RecordDialog
          section={section}
          item={editing.item}
          onClose={() => setEditing(null)}
          onSave={async (values) => {
            const result = await state.save(section.kind, editing.item?.id ?? null, values);
            if (result === null) {
              setEditing(null);
            }
            return result;
          }}
        />
      )}
      {removing === null ? null : (
        <RemoveDialog
          noun={section.noun}
          item={removing}
          onClose={() => setRemoving(null)}
          onRemove={async () => {
            const message = await state.remove(section.kind, removing.id);
            if (message === null) {
              setRemoving(null);
            }
            return message;
          }}
        />
      )}
    </section>
  );
}

function RecordCard({
  item,
  state,
  onEdit,
  onRemove,
}: {
  item: RecordItem;
  state: CampaignPreparationState;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const titleId = useId();
  const objectives = item.objectives ?? [];
  const objectivesDone = objectives.filter(({ done }) => done).length;
  return (
    <li className={styles.item}>
      <h3 id={titleId} className={styles.itemTitle}>
        {item.title}
      </h3>
      {item.details.length === 0 ? null : (
        <dl className={styles.details}>
          {item.details.map((detail) => (
            <div key={detail.label} className={styles.detail}>
              <dt className={styles.summaryLabel}>{detail.label}</dt>
              <dd className={styles.detailValue}>{detail.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {item.body === '' ? null : <p className={styles.body}>{item.body}</p>}
      {objectives.length === 0 ? null : (
        <fieldset className={`choice-group ${styles.objectives}`}>
          <legend className="choice-group__legend">Objectifs</legend>
          <span className={styles.objectivesBar} aria-hidden="true">
            <span
              className={styles.objectivesFill}
              style={{ width: `${Math.round((objectivesDone / objectives.length) * 100)}%` }}
            />
          </span>
          {objectives.map((objective, index) => (
            <label key={`${index}-${objective.text}`} className="choice-group__option">
              <input
                type="checkbox"
                checked={objective.done}
                onChange={() => state.toggleObjective(item.id, index)}
              />
              {objective.text}
            </label>
          ))}
        </fieldset>
      )}
      <div className={styles.actions}>
        {item.revealed === null ? null : (
          <Button
            variant="ghost"
            icon={item.revealed ? EyeOff : Eye}
            aria-describedby={titleId}
            onClick={() => state.toggleReveal(item.id)}
          >
            {item.revealed ? 'Cacher aux joueurs' : 'Révéler aux joueurs'}
          </Button>
        )}
        <Button variant="ghost" icon={Pencil} aria-describedby={titleId} onClick={onEdit}>
          Modifier
        </Button>
        <Button
          variant="ghost"
          icon={Trash2}
          className={styles.removeButton}
          aria-describedby={titleId}
          onClick={onRemove}
        >
          Supprimer
        </Button>
      </div>
    </li>
  );
}

function RecordDialog({
  section,
  item,
  onClose,
  onSave,
}: {
  section: RecordSectionState;
  item: RecordItem | null;
  onClose: () => void;
  onSave: (values: Record<string, string>) => Promise<SaveResult | null>;
}) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      section.fields.map((field) => [
        field.key,
        item?.values[field.key] ?? field.options?.[0]?.value ?? '',
      ]),
    ),
  );
  const [result, setResult] = useState<SaveResult | null>(null);
  const [isPending, setIsPending] = useState(false);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const fieldRefs = useRef(new Map<string, HTMLElement>());

  const setValue = (key: string, value: string) =>
    setValues((current) => ({ ...current, [key]: value }));
  const register = (key: string) => (element: HTMLElement | null) => {
    if (element === null) {
      fieldRefs.current.delete(key);
    } else {
      fieldRefs.current.set(key, element);
    }
  };

  return (
    <FormDialog
      title={item === null ? section.addLabel : `Modifier ${section.noun} « ${item.title} »`}
      onClose={onClose}
      initialFocus={firstFieldRef}
      formError={result?.formError ?? null}
      formErrorRef={errorRef}
      submitLabel="Enregistrer"
      isPending={isPending}
      onSubmit={() => {
        setIsPending(true);
        void onSave(values).then((next) => {
          setIsPending(false);
          setResult(next);
          if (next === null) {
            return;
          }
          const firstInvalid = section.fields.find(
            ({ key }) => next.fieldErrors[key] !== undefined,
          );
          if (firstInvalid !== undefined) {
            fieldRefs.current.get(firstInvalid.key)?.focus();
          } else {
            errorRef.current?.focus();
          }
        });
      }}
    >
      {section.fields.map((field, index) => {
        const error = result?.fieldErrors[field.key] ?? null;
        if (field.kind === 'select') {
          return (
            <SelectField
              key={field.key}
              ref={register(field.key)}
              label={field.label}
              value={values[field.key] ?? ''}
              options={field.options ?? []}
              onChange={(value) => setValue(field.key, value)}
              help={field.help}
            />
          );
        }
        if (field.kind === 'textarea') {
          return (
            <TextAreaField
              key={field.key}
              ref={register(field.key)}
              label={field.label}
              value={values[field.key] ?? ''}
              onChange={(value) => setValue(field.key, value)}
              help={field.help}
              error={error}
              required={field.required}
              rows={field.key === 'objectives' ? 4 : 6}
            />
          );
        }
        return (
          <TextField
            key={field.key}
            ref={(element) => {
              register(field.key)(element);
              if (index === 0) {
                firstFieldRef.current = element;
              }
            }}
            label={field.label}
            value={values[field.key] ?? ''}
            onChange={(value) => setValue(field.key, value)}
            help={field.help}
            error={error}
            required={field.required}
            autoComplete="off"
          />
        );
      })}
    </FormDialog>
  );
}

function RemoveDialog({
  noun,
  item,
  onClose,
  onRemove,
}: {
  noun: string;
  item: RecordItem;
  onClose: () => void;
  onRemove: () => Promise<string | null>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const focusRef = useRef<HTMLParagraphElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  return (
    <FormDialog
      title={`Supprimer ${noun} « ${item.title} »`}
      onClose={onClose}
      initialFocus={focusRef}
      formError={error}
      formErrorRef={errorRef}
      submitLabel="Supprimer"
      submitVariant="danger"
      isPending={isPending}
      onSubmit={() => {
        setIsPending(true);
        void onRemove().then((message) => {
          setIsPending(false);
          setError(message);
          if (message !== null) {
            errorRef.current?.focus();
          }
        });
      }}
    >
      <p ref={focusRef} tabIndex={-1}>
        Cette suppression est définitive.
      </p>
    </FormDialog>
  );
}
