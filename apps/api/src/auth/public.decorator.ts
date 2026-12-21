import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'lanterne:isPublic';

export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC, true);
