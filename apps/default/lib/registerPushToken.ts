/**
 * Web stub — push notifications are not supported in the browser.
 * Metro automatically uses registerPushToken.native.ts on iOS/Android,
 * so the native push modules never enter the web bundle.
 */
export async function getExpoPushToken(): Promise<string | null> {
  return null;
}
