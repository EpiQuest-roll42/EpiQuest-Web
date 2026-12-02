import { Button } from '../components/Button';
import { useOpenPlayerDisplay } from '../viewModels/useOpenPlayerDisplay';

export function GameMasterView() {
  const { isOpening, error, openPlayerDisplay } = useOpenPlayerDisplay();

  return (
    <>
      <h1 tabIndex={-1}>Campagne</h1>
      <Button isLoading={isOpening} onClick={() => void openPlayerDisplay()}>
        Ouvrir la vue joueurs
      </Button>
      {error !== null ? <p role="alert">{error}</p> : null}
    </>
  );
}
