import { useQuery } from '@tanstack/react-query';
import { useRepositories } from '../app/repositoriesContext';
import type { BestiaryAttribution } from './useBestiary';

export const ATTRIBUTION_ERROR_MESSAGE =
  'La mention d’attribution du SRD n’a pas pu être chargée. Réessayez.';

export const THIRD_PARTY_LICENSES = [
  {
    name: 'Icônes Lucide',
    license: 'ISC (icônes issues de Feather : MIT)',
    url: 'https://lucide.dev/license',
  },
  {
    name: 'Polices Inter et Lora',
    license: 'SIL Open Font License 1.1',
    url: 'https://openfontlicense.org',
  },
  {
    name: 'Police Cinzel (logo uniquement, en vectoriel)',
    license: 'SIL Open Font License 1.1',
    url: 'https://openfontlicense.org',
  },
  {
    name: 'Dés en 3D, three.js',
    license: 'MIT',
    url: 'https://github.com/mrdoob/three.js/blob/dev/LICENSE',
  },
  {
    name: 'Carte, Konva et react-konva',
    license: 'MIT',
    url: 'https://github.com/konvajs/konva/blob/master/LICENSE',
  },
] as const;

export interface AboutState {
  attribution: BestiaryAttribution | null;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
}

export function useAbout(): AboutState {
  const { srd } = useRepositories();
  const query = useQuery({
    queryKey: ['srd', 'attribution'],
    queryFn: () => srd.getAttribution(),
    staleTime: Infinity,
  });

  return {
    attribution: query.data ?? null,
    isLoading: query.isPending,
    error: query.isError ? ATTRIBUTION_ERROR_MESSAGE : null,
    retry: () => void query.refetch(),
  };
}
