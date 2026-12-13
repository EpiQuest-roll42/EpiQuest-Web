import { Button } from '../components/Button';

export function RouteErrorBoundary() {
  return (
    <main id="contenu-principal" tabIndex={-1} className="page stack">
      <h1>Quelque chose s’est mal passé</h1>
      <p>La page n’a pas pu s’afficher. Vos données enregistrées ne sont pas perdues.</p>
      <p>
        <Button onClick={() => window.location.reload()}>Réessayer</Button>{' '}
        <a className="button button--secondary" href="/campagnes">
          Retourner à mes campagnes
        </a>
      </p>
    </main>
  );
}
