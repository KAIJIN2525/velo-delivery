import { createEnv } from "convex-env";
import { v } from "convex/values";

/**
 * Backend environment variables for the Velo deployment.
 *
 * Add new env vars here and set them via:
 *   npx convex env set VAR_NAME value
 *
 * SITE_URL is used by Convex Auth for OAuth redirect callbacks.
 * Set it to your Convex site URL:
 *   npx convex env set SITE_URL https://energized-viper-296.convex.site
 */
const schema = {
  // Required for OAuth (Google, Apple) redirect callbacks.
  // Optional here so the backend boots before it is set.
  SITE_URL: v.optional(v.string()),

  // Add your own vars below, e.g.:
  // OPENAI_API_KEY: v.string(),
} as const;

type SchemaEnvType = ReturnType<typeof createEnv<typeof schema>>;

// Convex auto-injects these on every deployment.
type FullEnvType = SchemaEnvType & {
  CONVEX_SITE_URL: string;
  CONVEX_CLOUD_URL: string;
};

export const env = createEnv(schema) as FullEnvType;
