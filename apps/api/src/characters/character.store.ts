import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { CharacterBrief } from './character-brief.js';
import { Character } from './character.entity.js';

export abstract class CharacterStore {
  abstract findOwnedBrief(characterId: string, ownerId: string): Promise<CharacterBrief | null>;
}

export function toCharacterBrief(character: Character): CharacterBrief {
  return {
    id: character.id,
    name: character.name,
    status: character.status,
    level: character.level,
    species: character.species,
    class: character.characterClass,
  };
}

@Injectable()
export class TypeOrmCharacterStore extends CharacterStore {
  constructor(@InjectRepository(Character) private readonly characters: Repository<Character>) {
    super();
  }

  async findOwnedBrief(characterId: string, ownerId: string): Promise<CharacterBrief | null> {
    const character = await this.characters.findOneBy({ id: characterId, ownerId });
    return character === null ? null : toCharacterBrief(character);
  }
}
