import { useCallback, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';

const POPUP_BLOCKED_MESSAGE = "Autorisez les fenêtres pop-up pour ouvrir l'écran de table.";
const OPEN_ERROR_MESSAGE = "Impossible d'ouvrir l'écran de table. Veuillez réessayer.";
const CAMPAIGN_ERROR_MESSAGE = "Impossible d'identifier la campagne pour ouvrir l'écran de table.";

export interface OpenPlayerDisplayState {
  isOpening: boolean;
  error: string | null;
  openPlayerDisplay: () => Promise<void>;
}

export function useOpenPlayerDisplay(): OpenPlayerDisplayState {
  const { campaignId } = useParams();
  const { displaySessions } = useRepositories();
  const [isOpening, setIsOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestInProgress = useRef(false);

  const openPlayerDisplay = useCallback(async () => {
    if (requestInProgress.current) {
      return;
    }
    if (campaignId === undefined) {
      setError(CAMPAIGN_ERROR_MESSAGE);
      return;
    }

    const popup = window.open('about:blank', '_blank');
    if (popup === null) {
      setError(POPUP_BLOCKED_MESSAGE);
      return;
    }

    popup.opener = null;
    requestInProgress.current = true;
    setIsOpening(true);
    setError(null);

    try {
      const session = await displaySessions.create(campaignId);
      if (!popup.closed) {
        const displayUrl = new URL(`/vue-joueurs/${campaignId}`, window.location.origin);
        displayUrl.hash = session.token;
        popup.location.replace(displayUrl.href);
      }
    } catch {
      popup.close();
      setError(OPEN_ERROR_MESSAGE);
    } finally {
      requestInProgress.current = false;
      setIsOpening(false);
    }
  }, [campaignId, displaySessions]);

  return { isOpening, error, openPlayerDisplay };
}
