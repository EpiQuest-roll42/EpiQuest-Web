import { MonitorSmartphone, Settings, ShieldCheck, UserRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { DeleteAccountSetting } from './settings/DeleteAccountSetting';
import { DiceAnimationSetting } from './settings/DiceAnimationSetting';
import { EmailSetting } from './settings/EmailSetting';
import { PasswordSetting } from './settings/PasswordSetting';
import { SessionSetting } from './settings/SessionSetting';
import { UsernameSetting } from './settings/UsernameSetting';
import { PageHeader } from './PageHeader';
import styles from './SettingsView.module.css';

interface SettingsSection {
  id: string;
  label: string;
  icon: LucideIcon;
}

const PROFILE: SettingsSection = { id: 'profil', label: 'Profil', icon: UserRound };
const DISPLAY: SettingsSection = { id: 'affichage', label: 'Affichage', icon: MonitorSmartphone };
const ACCOUNT: SettingsSection = {
  id: 'compte-et-securite',
  label: 'Compte et sécurité',
  icon: ShieldCheck,
};
const SECTIONS = [PROFILE, DISPLAY, ACCOUNT];

function SectionTitle({ id, label, icon: Icon }: SettingsSection) {
  return (
    <h2 id={`${id}-titre`} className={styles.sectionTitle}>
      <span className={styles.sectionIcon} aria-hidden="true">
        <Icon />
      </span>
      {label}
    </h2>
  );
}

export function SettingsView() {
  return (
    <div className={`page page--narrow ${styles.page}`}>
      <PageHeader
        icon={Settings}
        title="Paramètres"
        description="Votre pseudo, l’affichage de la table et la sécurité de votre compte."
      />

      <nav className={styles.toc} aria-label="Sections des paramètres">
        <ul>
          {SECTIONS.map(({ id, label }) => (
            <li key={id}>
              <a href={`#${id}`}>{label}</a>
            </li>
          ))}
        </ul>
      </nav>

      <section
        id={PROFILE.id}
        className={`card stack ${styles.section}`}
        aria-labelledby={`${PROFILE.id}-titre`}
      >
        <div className={styles.row}>
          <SectionTitle {...PROFILE} />
          <a href="/profil">Voir mon profil</a>
        </div>
        <UsernameSetting />
      </section>

      <section
        id={DISPLAY.id}
        className={`card stack ${styles.section}`}
        aria-labelledby={`${DISPLAY.id}-titre`}
      >
        <SectionTitle {...DISPLAY} />
        <DiceAnimationSetting />
      </section>

      <section
        id={ACCOUNT.id}
        className={`card stack ${styles.section}`}
        aria-labelledby={`${ACCOUNT.id}-titre`}
      >
        <SectionTitle {...ACCOUNT} />
        <EmailSetting />
        <hr className={styles.separator} />
        <PasswordSetting />
        <hr className={styles.separator} />
        <SessionSetting />
        <DeleteAccountSetting />
      </section>
    </div>
  );
}
