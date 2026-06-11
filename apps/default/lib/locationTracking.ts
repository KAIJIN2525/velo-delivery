// Web stub — background location is native-only.
// Metro picks locationTracking.native.ts on iOS/Android automatically.
export async function startBackgroundLocation(): Promise<void> {}
export async function stopBackgroundLocation(): Promise<void> {}
export async function cacheLocationToken(_token: string): Promise<void> {}
