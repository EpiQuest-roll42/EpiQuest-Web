import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './user.entity.js';
import { TypeOrmUserStore, UserStore } from './user.store.js';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  providers: [{ provide: UserStore, useClass: TypeOrmUserStore }],
  exports: [UserStore],
})
export class UsersModule {}
