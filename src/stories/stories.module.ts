import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { SharedController, StoriesController } from './stories.controller';
import { StoriesService } from './stories.service';

@Module({
  imports: [NotificationsModule],
  controllers: [StoriesController, SharedController],
  providers: [StoriesService],
  exports: [StoriesService],
})
export class StoriesModule {}
