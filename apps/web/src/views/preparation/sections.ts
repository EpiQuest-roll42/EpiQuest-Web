import {
  FileText,
  Map,
  MapPin,
  NotebookPen,
  ScrollText,
  Settings,
  Swords,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { PreparationNavItem, PreparationSlug } from '../../viewModels/useCampaignPreparation';

export const SECTION_ICONS: Record<PreparationSlug, LucideIcon> = {
  carte: Map,
  rencontres: Swords,
  pnj: Users,
  lieux: MapPin,
  quetes: ScrollText,
  documents: FileText,
  notes: NotebookPen,
  joueurs: UserPlus,
  reglages: Settings,
};

const SECTION_GROUPS: readonly { title: string; slugs: readonly PreparationSlug[] }[] = [
  { title: 'À la table', slugs: ['carte', 'rencontres'] },
  { title: 'Univers', slugs: ['pnj', 'lieux', 'quetes', 'documents', 'notes'] },
  { title: 'Campagne', slugs: ['joueurs', 'reglages'] },
];

export function groupNavItems(
  items: readonly PreparationNavItem[],
): { title: string; items: PreparationNavItem[] }[] {
  return SECTION_GROUPS.map((group) => ({
    title: group.title,
    items: items.filter((item) => group.slugs.includes(item.slug)),
  })).filter((group) => group.items.length > 0);
}
