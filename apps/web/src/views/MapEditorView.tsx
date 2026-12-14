import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { Button } from '../components/Button';
import { Form } from '../components/Form';
import { FormAlert } from '../components/FormAlert';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useMapEditor, type EditorCell, type MapEditorState } from '../viewModels/useMapEditor';
import pages from './CampaignPages.module.css';
import { MapCanvas, type MapCellMark } from './scene/MapCanvas';
import styles from './MapEditorView.module.css';

export function MapEditorView() {
  const state = useMapEditor();

  if (state.isLoading || state.error !== null) {
    return (
      <div className={`page ${styles.page}`}>
        <h1 tabIndex={-1}>Éditeur de carte</h1>
        {state.error === null ? (
          <p className="note">Chargement de la carte…</p>
        ) : (
          <div className="stack">
            <p role="alert">{state.error}</p>
            <p className={pages.actions}>
              <Button variant="secondary" onClick={state.retry}>
                Réessayer
              </Button>
              <a className="button button--secondary" href={state.backPath}>
                Retour aux cartes
              </a>
            </p>
          </div>
        )}
      </div>
    );
  }

  return <Editor state={state} />;
}

function Editor({ state }: { state: MapEditorState }) {
  const saveErrorRef = useRef<HTMLParagraphElement>(null);
  const ids = {
    tools: useId(),
    map: useId(),
    help: useId(),
    layers: useId(),
    selection: useId(),
    background: useId(),
  };

  useEffect(() => {
    if (state.saveError !== null) {
      saveErrorRef.current?.focus();
    }
  }, [state.saveError]);

  return (
    <div className={`page ${styles.page}`}>
      <div className={styles.topBar}>
        <div className={pages.header}>
          <p className={pages.eyebrow}>Préparation · Cartes</p>
          <h1 className={pages.title} tabIndex={-1}>
            Carte : {state.name}
          </h1>
          <p className={styles.muted}>{state.gridLabel}</p>
          <p>
            <a href={state.backPath}>Retour aux cartes</a>
          </p>
        </div>
        <div className={styles.topActions}>
          <Button onClick={state.save} isLoading={state.isSaving}>
            Enregistrer
          </Button>
          {state.isActive ? (
            <p className={styles.status}>Affichée aux joueurs</p>
          ) : (
            <Button variant="secondary" onClick={state.showToPlayers} isLoading={state.isShowing}>
              Afficher aux joueurs
            </Button>
          )}
          {state.isDirty ? <p className="note">Modifications non enregistrées.</p> : null}
        </div>
      </div>
      <FormAlert ref={saveErrorRef} message={state.saveError} />
      {state.isConflict ? (
        <p>
          <Button variant="secondary" onClick={state.reload}>
            Recharger
          </Button>
        </p>
      ) : null}
      {state.showError === null ? null : <p role="alert">{state.showError}</p>}

      <div className={styles.layout}>
        <section className={`card stack ${styles.tools}`} aria-labelledby={ids.tools}>
          <h2 id={ids.tools} className={pages.title}>
            Outils
          </h2>
          <fieldset className="choice-group">
            <legend className="choice-group__legend">Outil actif</legend>
            <div className={styles.toolList}>
              {state.tools.map((tool) => (
                <label key={tool.value} className={styles.tool}>
                  <input
                    type="radio"
                    name="mapTool"
                    value={tool.value}
                    checked={state.tool === tool.value}
                    disabled={tool.disabled}
                    onChange={() => state.setTool(tool.value)}
                  />
                  {tool.label}
                </label>
              ))}
            </div>
          </fieldset>
          {state.hexNote === null ? null : <p className="note">{state.hexNote}</p>}
          <p id={ids.help} className={styles.muted}>
            {state.toolHelp}
          </p>
          <ToolPanel state={state} />
        </section>

        <section className={`card stack ${styles.board}`} aria-labelledby={ids.map}>
          <h2 id={ids.map} className={pages.title}>
            Carte
          </h2>
          <p className={styles.muted}>
            Cliquez sur une case pour utiliser l’outil. Au clavier : Tab jusqu’à la carte, flèches
            pour se déplacer, Entrée ou Espace pour utiliser l’outil sur la case.
            {state.selectedName === null ? null : ` Case sélectionnée : ${state.selectedName}.`}
          </p>
          <EditorBoard state={state} describedBy={ids.help} />
          <p className={styles.legend}>
            Légende : trait épais = mur, trait de couleur = porte (en pointillés si elle est
            ouverte), hachures = case cachée aux joueurs, contour = zone, case teintée en pointillés
            = gabarit, case teintée = case ajoutée à la sélection, contour en tirets = case choisie,
            losange = case de départ, rond avec une lettre = décor.
          </p>
        </section>

        <div className={`stack ${styles.side}`}>
          <section className="card stack" aria-labelledby={ids.layers}>
            <h2 id={ids.layers} className={pages.title}>
              Calques
            </h2>
            <fieldset className="choice-group">
              <legend className="choice-group__legend">Calques affichés dans l’éditeur</legend>
              <div className="choice-group__options">
                {state.layers.map((layer) => (
                  <label key={layer.key} className="choice-group__option">
                    <input
                      type="checkbox"
                      checked={layer.visible}
                      onChange={() => state.toggleLayer(layer.key)}
                    />
                    {layer.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className={styles.muted}>Le calque MJ n’est jamais envoyé aux joueurs.</p>
          </section>

          <section className="card stack" aria-labelledby={ids.selection}>
            <h2 id={ids.selection} className={pages.title}>
              Sélection
            </h2>
            {state.selectedName === null ? (
              <p className="note">
                Avec l’outil Sélection, choisissez une case pour voir ses éléments.
              </p>
            ) : state.selection.length === 0 ? (
              <p className="note">Case {state.selectedName} : aucun élément.</p>
            ) : (
              <ul className={styles.items} aria-label={`Éléments de la case ${state.selectedName}`}>
                {state.selection.map((item) => (
                  <li key={item.id} className={styles.item}>
                    <span id={`${ids.selection}-${item.id}`}>{item.label}</span>
                    <span className={styles.itemActions}>
                      {item.door === null ? null : (
                        <Button
                          variant="secondary"
                          aria-describedby={`${ids.selection}-${item.id}`}
                          onClick={() => state.toggleDoor(item.id)}
                        >
                          {item.door.state === 'open' ? 'Fermer la porte' : 'Ouvrir la porte'}
                        </Button>
                      )}
                      {item.editable ? (
                        <Button
                          variant="secondary"
                          aria-describedby={`${ids.selection}-${item.id}`}
                          onClick={() => state.editItem(item.id)}
                        >
                          Modifier
                        </Button>
                      ) : null}
                      {item.removable ? (
                        <Button
                          variant="danger"
                          aria-describedby={`${ids.selection}-${item.id}`}
                          onClick={() => state.removeItem(item.id)}
                        >
                          Retirer
                        </Button>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {state.doorError === null ? null : <p role="alert">{state.doorError}</p>}
          </section>

          <section className="card stack" aria-labelledby={ids.background}>
            <h2 id={ids.background} className={pages.title}>
              Fond de carte
            </h2>
            <p className={styles.muted}>
              {state.hasBackground ? 'Un fond est enregistré.' : 'Aucun fond pour le moment.'}
            </p>
            <BackgroundField state={state} />
          </section>
        </div>
      </div>

      <details className="calculation">
        <summary>Vue texte de la carte</summary>
        <TextView state={state} />
      </details>
    </div>
  );
}

function ToolPanel({ state }: { state: MapEditorState }) {
  if (state.tool === 'wall' || state.tool === 'door') {
    return (
      <div className="stack">
        <SelectField
          label="Côté des cases"
          value={state.side}
          options={state.sideOptions}
          onChange={(value) => state.setSide(value as MapEditorState['side'])}
        />
        {state.tool === 'door' ? (
          <label className="choice-group__option">
            <input
              type="checkbox"
              checked={state.doorSecret}
              onChange={(event) => state.setDoorSecret(event.target.checked)}
            />
            Porte secrète (vue comme un mur par les joueurs)
          </label>
        ) : null}
        {state.wallChainActive ? (
          <p className={styles.status}>
            Tracé du mur en cours{' '}
            <Button variant="secondary" onClick={state.endWallChain}>
              Terminer le tracé
            </Button>
          </p>
        ) : null}
        {state.anchorName === null ? null : (
          <p className={styles.status}>
            Case de départ : {state.anchorName}{' '}
            <Button variant="secondary" onClick={state.cancelAnchor}>
              Annuler
            </Button>
          </p>
        )}
        {state.segmentError === null ? null : (
          <p className="field__error" role="alert">
            {state.segmentError}
          </p>
        )}
      </div>
    );
  }
  if (state.tool === 'area') {
    return (
      <Form className="stack" onSubmit={state.addArea}>
        <p className={styles.status}>
          {state.pendingCount} case{state.pendingCount > 1 ? 's' : ''} choisie
          {state.pendingCount > 1 ? 's' : ''}
        </p>
        <TextField
          label="Nom de la zone"
          value={state.areaName}
          onChange={state.setAreaName}
          autoComplete="off"
          help="60 caractères au plus. Un lieu pourra reprendre ce nom."
          error={state.areaError}
        />
        <label className="choice-group__option">
          <input
            type="checkbox"
            checked={state.areaPublic}
            onChange={(event) => state.setAreaPublic(event.target.checked)}
          />
          Nom visible des joueurs
        </label>
        <div className={pages.actions}>
          <Button type="submit" variant="secondary">
            Ajouter la zone
          </Button>
          <Button variant="secondary" onClick={state.clearPending}>
            Vider la sélection
          </Button>
        </div>
      </Form>
    );
  }
  if (state.tool === 'decor') {
    return (
      <div className="stack">
        <SelectField
          label="Décor"
          value={state.decorKind}
          options={state.decorOptions}
          onChange={state.setDecorKind}
        />
        <fieldset className="choice-group">
          <legend className="choice-group__legend">Calque</legend>
          <div className="choice-group__options">
            <label className="choice-group__option">
              <input
                type="radio"
                name="decorLayer"
                checked={state.decorLayer === 'decor'}
                onChange={() => state.setDecorLayer('decor')}
              />
              Décor (visible des joueurs)
            </label>
            <label className="choice-group__option">
              <input
                type="radio"
                name="decorLayer"
                checked={state.decorLayer === 'gm'}
                onChange={() => state.setDecorLayer('gm')}
              />
              Calque MJ (jamais envoyé aux joueurs)
            </label>
          </div>
        </fieldset>
      </div>
    );
  }
  if (state.tool === 'token') {
    return (
      <div className="stack">
        <SelectField
          label="Pion à déplacer"
          value={state.movingTokenId}
          options={state.tokenOptions}
          onChange={state.setMovingTokenId}
        />
        {state.tokenError === null ? null : <p role="alert">{state.tokenError}</p>}
        <p className={styles.muted}>
          Les pions s’ajoutent depuis le constructeur de rencontres et la table de jeu.
        </p>
      </div>
    );
  }
  if (state.tool === 'fog') {
    return (
      <div className="stack">
        <p className={styles.status}>
          {state.pendingCount} case{state.pendingCount > 1 ? 's' : ''} choisie
          {state.pendingCount > 1 ? 's' : ''}
        </p>
        <div className={pages.actions}>
          <Button
            variant="secondary"
            onClick={() => state.applyFog('reveal')}
            disabled={state.isFogPending}
          >
            Révéler
          </Button>
          <Button
            variant="secondary"
            onClick={() => state.applyFog('hide')}
            disabled={state.isFogPending}
          >
            Recacher
          </Button>
          <Button variant="secondary" onClick={state.clearPending}>
            Vider la sélection
          </Button>
        </div>
        <label className="choice-group__option">
          <input
            type="checkbox"
            checked={state.revealAll}
            disabled={state.isFogPending}
            onChange={(event) => state.setRevealAll(event.target.checked)}
          />
          Toute la carte visible
        </label>
        <Button variant="secondary" onClick={state.resetFog} disabled={state.isFogPending}>
          Effacer les révélations manuelles
        </Button>
        {state.fogError === null ? null : <p role="alert">{state.fogError}</p>}
        <p className={styles.muted}>
          Le brouillard s’applique tout de suite, sans « Enregistrer ». La révélation automatique
          par la ligne de vue arrive plus tard.
        </p>
      </div>
    );
  }
  if (state.tool === 'template') {
    return <TemplatePanel state={state} />;
  }
  if (state.tool === 'measure') {
    return (
      <div className="stack">
        {state.anchorName === null ? null : (
          <p className={styles.status}>Case de départ : {state.anchorName}</p>
        )}
        <p className={styles.status}>{state.measurement ?? 'Aucune mesure pour le moment.'}</p>
        <p className={styles.muted}>Une case vaut 1,5 m, diagonales comprises.</p>
      </div>
    );
  }
  return null;
}

function EditorBoard({ state, describedBy }: { state: MapEditorState; describedBy: string }) {
  const [gridFocused, setGridFocused] = useState(false);
  const focusedCell = state.cellRows.flat().find((cell) => cell.key === state.focusedKey) ?? null;
  const marks: MapCellMark[] =
    gridFocused && focusedCell !== null
      ? [...state.canvasMarks, { col: focusedCell.col, row: focusedCell.row, kind: 'focus' }]
      : state.canvasMarks;

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setGridFocused(false);
    }
  };

  return (
    <div className={`${styles.canvas} ${gridFocused ? styles.canvasFocused : ''}`}>
      {state.canvasMap === null ? null : (
        <MapCanvas
          map={state.canvasMap}
          label={`Carte ${state.name}, dessinée : la grille au clavier qui suit la décrit case par case.`}
          editing={{
            marks,
            onCellClick: ({ col, row }) => {
              state.focusCell(col, row);
              state.activateCell(col, row);
            },
            ...(state.canvasPointer === null ? {} : { pointer: state.canvasPointer }),
            ...(state.canvasStroke === null ? {} : { stroke: state.canvasStroke }),
          }}
        />
      )}
      <div className="visually-hidden" onFocus={() => setGridFocused(true)} onBlur={onBlur}>
        <MapGrid state={state} describedBy={describedBy} />
      </div>
      {gridFocused && focusedCell !== null ? (
        <p className={styles.focusCaption} aria-hidden="true">
          {focusedCell.label}
        </p>
      ) : null}
    </div>
  );
}

const MOVES: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

function MapGrid({ state, describedBy }: { state: MapEditorState; describedBy: string }) {
  const gridRef = useRef<HTMLDivElement>(null);

  const moveFocus = (col: number, row: number) => {
    const target = {
      col: Math.min(Math.max(col, 0), state.cols - 1),
      row: Math.min(Math.max(row, 0), state.rows - 1),
    };
    state.focusCell(target.col, target.row);
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-cell="${target.col}-${target.row}"]`)
      ?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, cell: EditorCell) => {
    const move = MOVES[event.key];
    if (move !== undefined) {
      event.preventDefault();
      moveFocus(cell.col + move[0], cell.row + move[1]);
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      moveFocus(0, event.ctrlKey ? 0 : cell.row);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      moveFocus(state.cols - 1, event.ctrlKey ? state.rows - 1 : cell.row);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      state.activateCell(cell.col, cell.row);
    }
  };

  return (
    <div
      ref={gridRef}
      role="grid"
      aria-label={`Carte ${state.name}`}
      aria-describedby={describedBy}
      aria-rowcount={state.rows + 1}
      aria-colcount={state.cols + 1}
    >
      <div role="row">
        <span role="columnheader">
          <span className="visually-hidden">Lignes</span>
        </span>
        {state.columnLabels.map((label) => (
          <span key={label} role="columnheader">
            {label}
          </span>
        ))}
      </div>
      {state.cellRows.map((cells, row) => (
        <div key={row} role="row">
          <span role="rowheader">{row + 1}</span>
          {cells.map((cell) => (
            <div
              key={cell.key}
              role="gridcell"
              data-cell={cell.key}
              tabIndex={state.focusedKey === cell.key ? 0 : -1}
              aria-label={cell.label}
              aria-selected={cell.selected || cell.pending}
              onClick={() => state.activateCell(cell.col, cell.row)}
              onFocus={() => state.focusCell(cell.col, cell.row)}
              onKeyDown={(event) => onKeyDown(event, cell)}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

function BackgroundField({ state }: { state: MapEditorState }) {
  const id = useId();
  const helpId = useId();

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        Envoyer un fond
      </label>
      <p id={helpId} className="field__help">
        PNG, JPEG ou WebP, 10 Mo et 8 192 × 8 192 pixels au plus.
      </p>
      <input
        id={id}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-describedby={helpId}
        disabled={state.isUploading}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file !== undefined) {
            state.uploadBackground(file);
          }
          event.target.value = '';
        }}
      />
      {state.isUploading ? <p className="note">Envoi du fond…</p> : null}
      {state.backgroundError === null ? null : (
        <p role="alert" className="field__error">
          {state.backgroundError}
        </p>
      )}
    </div>
  );
}

function TextView({ state }: { state: MapEditorState }) {
  const groups = [
    { title: 'Pions', items: state.textView.tokens },
    { title: 'Murs', items: state.textView.walls },
    { title: 'Portes', items: state.textView.doors },
    { title: 'Zones', items: state.textView.areas },
    { title: 'Décor', items: state.textView.decor },
    { title: 'Gabarits', items: state.textView.templates },
  ];
  return (
    <div className="stack">
      {groups.map((group) => (
        <div key={group.title}>
          <h3>{group.title}</h3>
          {group.items.length === 0 ? (
            <p className="note">Aucun.</p>
          ) : (
            <ul>
              {group.items.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

function TemplatePanel({ state }: { state: MapEditorState }) {
  const { template } = state;
  const shapeRef = useRef<HTMLSelectElement>(null);
  const isEditing = template.editingLabel !== null;

  useEffect(() => {
    if (template.editRequest > 0) {
      shapeRef.current?.focus();
    }
  }, [template.editRequest]);

  return (
    <div className="stack">
      {isEditing ? (
        <p className="note">
          Modification du gabarit : {template.editingLabel}. Choisissez une case pour déplacer son
          origine, ou enregistrez sans le déplacer.
        </p>
      ) : null}
      <SelectField
        ref={shapeRef}
        label="Forme"
        value={template.shape}
        options={template.shapeOptions}
        onChange={(value) => template.setShape(value as typeof template.shape)}
      />
      <TextField
        label="Taille en mètres"
        value={template.size}
        onChange={template.setSize}
        inputMode="decimal"
        autoComplete="off"
        help="Rayon pour une sphère ou un cylindre, longueur pour un cône ou une ligne, côté pour un cube."
      />
      {template.shape === 'line' ? (
        <TextField
          label="Largeur en mètres"
          value={template.width}
          onChange={template.setWidth}
          inputMode="decimal"
          autoComplete="off"
        />
      ) : null}
      {template.hasDirection ? (
        <TextField
          label="Direction en degrés"
          value={template.direction}
          onChange={template.setDirection}
          inputMode="numeric"
          autoComplete="off"
          help="0 = nord, 90 = est, 180 = sud, 270 = ouest."
        />
      ) : null}
      <TextField
        label="Nom du gabarit"
        value={template.label}
        onChange={template.setLabel}
        autoComplete="off"
        help="Facultatif, 60 caractères au plus. Par exemple « Nuage de brouillard »."
      />
      <label className="choice-group__option">
        <input
          type="checkbox"
          checked={template.isPublic}
          onChange={(event) => template.setPublic(event.target.checked)}
        />
        Visible des joueurs
      </label>
      {isEditing ? (
        <div className={pages.actions}>
          <Button onClick={template.saveEdit} isLoading={template.isPending}>
            Enregistrer le gabarit
          </Button>
          <Button variant="secondary" onClick={template.cancelEdit}>
            Annuler la modification
          </Button>
        </div>
      ) : null}
      {template.isPending && !isEditing ? <p className="note">Pose du gabarit…</p> : null}
      {template.error === null ? null : <p role="alert">{template.error}</p>}
      <p className={styles.muted}>
        Le serveur calcule les cases touchées. Pour modifier ou retirer un gabarit, utilisez l’outil
        Sélection.
      </p>
    </div>
  );
}
