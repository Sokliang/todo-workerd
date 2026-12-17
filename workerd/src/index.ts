
import type {
  ScheduledController,
  MessageBatch,
} from "@cloudflare/workers-types";
import { app } from "./app";

export { UserDirectory } from "./durable-objects/user-directory";
export { UserShard } from "./durable-objects/user-shard";
export { UserDatabase } from "./durable-objects/user-database";

export default {
  fetch: app.fetch,

  async scheduled(controller: ScheduledController) {
    console.log("[CRON] Scheduled task executed!");
    console.log("[CRON] Expression:", controller.cron);
    console.log(
      "[CRON] Scheduled time:",
      new Date(controller.scheduledTime).toISOString(),
    );
  },

  async queue(batch: MessageBatch<unknown>) {
    for (const message of batch.messages) {
      console.log("[QUEUE] Message received:", message.body);
      message.ack();
    }
  },
};



