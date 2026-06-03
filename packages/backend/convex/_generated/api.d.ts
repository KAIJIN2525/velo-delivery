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
import type * as fleet from "../fleet.js";
import type * as functions from "../functions.js";
import type * as http from "../http.js";
import type * as migrations from "../migrations.js";
import type * as notifications from "../notifications.js";
import type * as payments from "../payments.js";
import type * as rateLimit from "../rateLimit.js";
import type * as riders from "../riders.js";
import type * as rules from "../rules.js";
import type * as storage from "../storage.js";
import type * as trips from "../trips.js";
import type * as userProfiles from "../userProfiles.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  customers: typeof customers;
  fleet: typeof fleet;
  functions: typeof functions;
  http: typeof http;
  migrations: typeof migrations;
  notifications: typeof notifications;
  payments: typeof payments;
  rateLimit: typeof rateLimit;
  riders: typeof riders;
  rules: typeof rules;
  storage: typeof storage;
  trips: typeof trips;
  userProfiles: typeof userProfiles;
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
  actionCache: any;
  migrations: any;
  rateLimiter: any;
  pushNotifications: any;
  workflow: any;
  agent: any;
  rag: any;
  crons: any;
  shardedCounter: any;
  aggregate: any;
};
