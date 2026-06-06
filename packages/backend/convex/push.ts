import { PushNotifications } from "@convex-dev/expo-push-notifications";
import { components } from "./_generated/api";
import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { Id } from "./_generated/dataModel";

/**
 * Expo push notifications, keyed by our app's users table.
 * Tokens are recorded per user; sends are batched + delivered by the component.
 */
export const pushNotifications = new PushNotifications<Id<"users">>(
  components.pushNotifications
);

/** Client calls this after login to register its Expo push token. */
export const recordPushToken = mutation({
  args: { token: v.string() },
  returns: v.null(),
  handler: async (ctx, { token }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    await pushNotifications.recordToken(ctx, { userId, pushToken: token });
    return null;
  },
});

/** Client calls this on logout to stop receiving pushes on this device. */
export const removePushToken = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    await pushNotifications.removeToken(ctx, { userId });
    return null;
  },
});

/**
 * Fire-and-forget push send used by other backend modules.
 * Never throws — a missing token must not break the triggering mutation.
 */
export async function sendPush(
  ctx: any,
  userId: Id<"users">,
  title: string,
  body: string
): Promise<void> {
  try {
    await pushNotifications.sendPushNotification(ctx, {
      userId,
      notification: { title, body },
      allowUnregisteredTokens: true,
    });
  } catch {
    // ignore — user may not have a registered device
  }
}
