import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ImagesController } from './images.controller.js';

@Module({ imports: [AuthModule], controllers: [ImagesController] })
export class ImagesModule {}
