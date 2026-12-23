import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Character } from './character.entity.js';
import { CharacterStore, TypeOrmCharacterStore } from './character.store.js';

@Module({
  imports: [TypeOrmModule.forFeature([Character])],
  providers: [{ provide: CharacterStore, useClass: TypeOrmCharacterStore }],
  exports: [CharacterStore],
})
export class CharactersModule {}
