export type CharacterStatus = 'draft' | 'active';

export interface RuleRef {
  id: string;
  name: string;
}

export interface CharacterBrief {
  id: string;
  name: string;
  status: CharacterStatus;
  level: number;
  species: RuleRef | null;
  class: RuleRef | null;
}
