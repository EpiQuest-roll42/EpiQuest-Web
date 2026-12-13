import { useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { FormDialog } from '../../components/FormDialog';
import type { CombatCandidate } from '../../viewModels/useCombatLifecycle';

export function StartCombatButton({
  candidates,
  onStart,
}: {
  candidates: readonly CombatCandidate[];
  onStart: (tokenIds: readonly string[]) => Promise<string | null>;
}) {
  const [isOpen, setIsOpen] = useState(false);
  if (candidates.length === 0) {
    return <p className="note">Posez des pions sur la carte active pour lancer un combat.</p>;
  }
  return (
    <>
      <Button onClick={() => setIsOpen(true)}>Lancer un combat</Button>
      {isOpen ? (
        <StartCombatDialog
          candidates={candidates}
          onClose={() => setIsOpen(false)}
          onStart={async (tokenIds) => {
            const message = await onStart(tokenIds);
            if (message === null) {
              setIsOpen(false);
            }
            return message;
          }}
        />
      ) : null}
    </>
  );
}

function StartCombatDialog({
  candidates,
  onClose,
  onStart,
}: {
  candidates: readonly CombatCandidate[];
  onClose: () => void;
  onStart: (tokenIds: readonly string[]) => Promise<string | null>;
}) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(
    () => new Set(candidates.map(({ tokenId }) => tokenId)),
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const firstRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  return (
    <FormDialog
      title="Lancer un combat"
      description="Le serveur lance l’initiative de chaque combattant. Celle des créatures reste cachée aux joueurs."
      onClose={onClose}
      initialFocus={firstRef}
      formError={error}
      formErrorRef={errorRef}
      submitLabel="Lancer le combat"
      isPending={isPending}
      onSubmit={() => {
        setIsPending(true);
        void onStart(
          candidates.flatMap(({ tokenId }) => (chosen.has(tokenId) ? [tokenId] : [])),
        ).then((message) => {
          setIsPending(false);
          setError(message);
          if (message !== null) {
            errorRef.current?.focus();
          }
        });
      }}
    >
      <fieldset className="choice-group">
        <legend className="choice-group__legend">Combattants</legend>
        <div className="choice-group__options">
          {candidates.map((candidate, index) => (
            <label key={candidate.tokenId} className="choice-group__option">
              <input
                ref={index === 0 ? firstRef : undefined}
                type="checkbox"
                checked={chosen.has(candidate.tokenId)}
                onChange={(event) => {
                  const next = new Set(chosen);
                  if (event.target.checked) {
                    next.add(candidate.tokenId);
                  } else {
                    next.delete(candidate.tokenId);
                  }
                  setChosen(next);
                }}
              />
              {candidate.name} · {candidate.kindLabel}
              {candidate.hidden ? ' · caché aux joueurs' : ''}
            </label>
          ))}
        </div>
      </fieldset>
    </FormDialog>
  );
}
