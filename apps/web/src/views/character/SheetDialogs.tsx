import { useRef, useState } from 'react';
import { FormDialog } from '../../components/FormDialog';
import { SelectField } from '../../components/SelectField';
import { TextField } from '../../components/TextField';
import {
  HIT_POINTS_AMOUNT_ERROR,
  parseHitPointsAmount,
  type HitPointsKind,
} from '../../viewModels/characterSheet';

interface SheetDialogProps {
  error: string | null;
  isPending: boolean;
  onClose: () => void;
}

export function ShortRestDialog({
  hitDiceRemaining,
  hitDiceLabel,
  onRest,
  ...dialog
}: SheetDialogProps & {
  hitDiceRemaining: number;
  hitDiceLabel: string;
  onRest: (hitDice: number) => void;
}) {
  const [hitDice, setHitDice] = useState('0');
  const selectRef = useRef<HTMLSelectElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const options = Array.from({ length: hitDiceRemaining + 1 }, (_, count) => ({
    value: String(count),
    label: String(count),
  }));

  return (
    <FormDialog
      title="Repos court"
      description={`Dés de vie restants : ${hitDiceLabel}. Chaque dé dépensé est lancé par le serveur, plus votre modificateur de Constitution.`}
      onClose={dialog.onClose}
      initialFocus={selectRef}
      formError={dialog.error}
      formErrorRef={errorRef}
      onSubmit={() => onRest(Number(hitDice))}
      submitLabel="Prendre un repos court"
      isPending={dialog.isPending}
    >
      <SelectField
        ref={selectRef}
        label="Dés de vie à dépenser"
        value={hitDice}
        options={options}
        onChange={setHitDice}
      />
    </FormDialog>
  );
}

export function LongRestDialog({ onRest, ...dialog }: SheetDialogProps & { onRest: () => void }) {
  const focusRef = useRef<HTMLParagraphElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  return (
    <FormDialog
      title="Repos long"
      onClose={dialog.onClose}
      initialFocus={focusRef}
      formError={dialog.error}
      formErrorRef={errorRef}
      onSubmit={onRest}
      submitLabel="Prendre un repos long"
      isPending={dialog.isPending}
    >
      <p ref={focusRef} tabIndex={-1}>
        Le personnage récupère tous ses PV, la moitié de ses dés de vie et ses emplacements de
        sorts. Les PV temporaires sont perdus.
      </p>
    </FormDialog>
  );
}

const KIND_OPTIONS: { value: HitPointsKind; label: string }[] = [
  { value: 'damage', label: 'Dégâts' },
  { value: 'healing', label: 'Soins' },
  { value: 'temporary', label: 'PV temporaires' },
];

function isHitPointsKind(value: string): value is HitPointsKind {
  return KIND_OPTIONS.some((option) => option.value === value);
}

export function HitPointsDialog({
  hitPointsLabel,
  onAdjust,
  ...dialog
}: SheetDialogProps & {
  hitPointsLabel: string;
  onAdjust: (kind: HitPointsKind, amount: number) => void;
}) {
  const [kind, setKind] = useState<HitPointsKind>('damage');
  const [amount, setAmount] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  return (
    <FormDialog
      title="Corriger les PV"
      description={`Actuellement : ${hitPointsLabel}.`}
      onClose={dialog.onClose}
      initialFocus={selectRef}
      formError={dialog.error}
      formErrorRef={errorRef}
      onSubmit={() => {
        const value = parseHitPointsAmount(amount);
        if (value === null) {
          setAmountError(HIT_POINTS_AMOUNT_ERROR);
          return;
        }
        setAmountError(null);
        onAdjust(kind, value);
      }}
      submitLabel="Corriger"
      isPending={dialog.isPending}
    >
      <SelectField
        ref={selectRef}
        label="Type de correction"
        value={kind}
        options={KIND_OPTIONS}
        onChange={(value) => {
          if (isHitPointsKind(value)) {
            setKind(value);
          }
        }}
      />
      <TextField
        label="Nombre de PV"
        value={amount}
        onChange={setAmount}
        inputMode="numeric"
        required
        error={amountError}
      />
    </FormDialog>
  );
}
