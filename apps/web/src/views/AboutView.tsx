import { Accessibility, BookOpen, Info, Scale, Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../components/Button';
import { THIRD_PARTY_LICENSES, useAbout } from '../viewModels/useAbout';
import styles from './AboutView.module.css';
import { PageHeader } from './PageHeader';

function AboutSection({
  id,
  titleId,
  title,
  icon: Icon,
  children,
}: {
  id?: string;
  titleId: string;
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`card ${styles.section}`} aria-labelledby={titleId}>
      <span className={styles.icon} aria-hidden="true">
        <Icon />
      </span>
      <div className={styles.body}>
        <h2 id={titleId} className="card__title">
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

export function AboutView() {
  const { attribution, isLoading, error, retry } = useAbout();

  return (
    <div className={`page page--narrow ${styles.page}`}>
      <PageHeader
        icon={Info}
        title="À propos de Lanterne"
        description="Une table de jeu de rôle virtuelle compatible 5e édition, pensée pour jouer autour d’une même table."
      />

      <AboutSection titleId="a-propos-produit" title="Le produit" icon={Sparkles}>
        <p>
          Lanterne est une table de jeu de rôle virtuelle sur deux écrans : le MJ prépare et mène la
          partie, les joueurs suivent leur fiche et la carte, et l’écran de table s’affiche sur un
          écran partagé.
        </p>
        <p>
          Compatible 5e édition. Les règles, les espèces, les classes, les sorts et les créatures
          viennent uniquement du SRD 5.1.
        </p>
      </AboutSection>

      <AboutSection titleId="a-propos-srd" title="Contenu de règles" icon={BookOpen}>
        {isLoading ? <p className="note">Chargement de la mention d’attribution…</p> : null}
        {error === null ? null : (
          <div className="stack">
            <p role="alert">{error}</p>
            <Button variant="secondary" onClick={retry}>
              Réessayer
            </Button>
          </div>
        )}
        {attribution === null ? null : (
          <>
            <p>{attribution.text}</p>
            <p className="note">
              Source :{' '}
              <a href={attribution.sourceUrl} rel="noreferrer">
                {attribution.sourceDocument}
              </a>{' '}
              · Licence :{' '}
              <a href={attribution.licenseUrl} rel="license noreferrer">
                {attribution.license}
              </a>
            </p>
          </>
        )}
      </AboutSection>

      <AboutSection titleId="a-propos-licences" title="Licences des ressources" icon={Scale}>
        <ul className={styles.licences}>
          {THIRD_PARTY_LICENSES.map((resource) => (
            <li key={resource.name}>
              <span className={styles.licenceName}>{resource.name}</span>
              <a href={resource.url} rel="license noreferrer">
                {resource.license}
              </a>
            </li>
          ))}
        </ul>
      </AboutSection>

      <AboutSection
        id="accessibilite"
        titleId="a-propos-accessibilite"
        title="Déclaration d’accessibilité"
        icon={Accessibility}
      >
        <p>
          Lanterne vise la conformité au niveau AA des WCAG 2.2. Chaque écran est vérifié
          automatiquement au clavier et avec axe, dans les deux palettes. Les vérifications
          manuelles (lecteur d’écran, zoom à 200 %, largeur de 320 px) sont en cours : l’état de
          conformité n’est donc pas encore établi.
        </p>
        <p>
          La carte a toujours une vue texte, qui liste les pions, les portes et les zones visibles.
          Les dés en 3D sont décoratifs : le résultat d’un jet est toujours écrit, et ils ne roulent
          pas si votre appareil demande moins d’animations.
        </p>
      </AboutSection>
    </div>
  );
}
