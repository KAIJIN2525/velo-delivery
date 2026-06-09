/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as customers from "../customers.js";
import type * as deliveryZones from "../deliveryZones.js";
import type * as env from "../env.js";
import type * as fleet from "../fleet.js";
import type * as functions from "../functions.js";
import type * as http from "../http.js";
import type * as maps from "../maps.js";
import type * as migrations from "../migrations.js";
import type * as notifications from "../notifications.js";
import type * as payments from "../payments.js";
import type * as paystack from "../paystack.js";
import type * as push from "../push.js";
import type * as rateLimit from "../rateLimit.js";
import type * as reports from "../reports.js";
import type * as riders from "../riders.js";
import type * as sms from "../sms.js";
import type * as storage from "../storage.js";
import type * as subscriptions from "../subscriptions.js";
import type * as trips from "../trips.js";
import type * as userProfiles from "../userProfiles.js";
import type * as wallet from "../wallet.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  customers: typeof customers;
  deliveryZones: typeof deliveryZones;
  env: typeof env;
  fleet: typeof fleet;
  functions: typeof functions;
  http: typeof http;
  maps: typeof maps;
  migrations: typeof migrations;
  notifications: typeof notifications;
  payments: typeof payments;
  paystack: typeof paystack;
  push: typeof push;
  rateLimit: typeof rateLimit;
  reports: typeof reports;
  riders: typeof riders;
  sms: typeof sms;
  storage: typeof storage;
  subscriptions: typeof subscriptions;
  trips: typeof trips;
  userProfiles: typeof userProfiles;
  wallet: typeof wallet;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  actionCache: import("@convex-dev/action-cache/_generated/component.js").ComponentApi<"actionCache">;
  migrations: import("@convex-dev/migrations/_generated/component.js").ComponentApi<"migrations">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  pushNotifications: import("@convex-dev/expo-push-notifications/_generated/component.js").ComponentApi<"pushNotifications">;
  workflow: import("@convex-dev/workflow/_generated/component.js").ComponentApi<"workflow">;
  agent: import("@convex-dev/agent/_generated/component.js").ComponentApi<"agent">;
  rag: import("@convex-dev/rag/_generated/component.js").ComponentApi<"rag">;
  crons: import("@convex-dev/crons/_generated/component.js").ComponentApi<"crons">;
  shardedCounter: import("@convex-dev/sharded-counter/_generated/component.js").ComponentApi<"shardedCounter">;
  aggregate: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"aggregate">;
};
