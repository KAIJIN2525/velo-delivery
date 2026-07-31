# Velo

Velo is a multi-role delivery operations platform for dispatch owners, riders, and customers. It combines live trip tracking, route planning, fleet management, payments, notifications, and delivery reporting in one Expo application backed by Convex.

The app runs on Android, iOS, and the web from a shared React Native codebase.

## Product experiences

### Owners

- Monitor operational metrics and active trips from a central dashboard
- Create and dispatch deliveries with pickup and drop-off route previews
- Track riders and deliveries on a live map
- Manage riders, customers, delivery zones, and subscription plans
- Review payments, performance reports, and notifications

### Riders

- View assigned and active deliveries
- Navigate pickup and drop-off routes
- Share live and background location updates
- Update trip progress and delivery status
- Review trip history, performance, profile, wallet, and payouts

### Customers

- Follow active deliveries in real time
- Review current and previous orders
- Save and manage delivery addresses
- Receive delivery notifications and manage their profile

## Technology

| Area | Technology |
| --- | --- |
| Application | Expo 55, React Native 0.83, React 19, Expo Router |
| Backend | Convex queries, mutations, actions, HTTP routes, and authentication |
| Maps | Google Maps Platform and `react-native-maps` |
| Motion | React Native Reanimated |
| Payments | Paystack |
| Messaging | Expo push notifications and Termii SMS |
| Tooling | TypeScript, ESLint, Vitest, Turborepo, Yarn workspaces |

## Repository structure

```text
.
|-- apps/
|   `-- default/              # Velo Expo application
|       |-- app/              # Expo Router routes grouped by role
|       |-- components/       # Shared UI, maps, modals, and navigation
|       `-- lib/              # Theme, tracking, routing, and utility modules
|-- packages/
|   `-- backend/
|       `-- convex/           # Schema and backend functions
|-- assets/                   # Shared icons, splash artwork, and fonts
|-- package.json              # Workspace scripts
`-- turbo.json                # Monorepo task configuration
```

## Prerequisites

- Node.js 20 or newer
- Yarn 1.22
- A Convex project
- An Expo account and EAS CLI for device builds
- Google Maps Platform keys for production map builds

The native app uses an Expo development build because it includes native maps, notifications, background location, and secure storage.

## Local setup

1. Install workspace dependencies:

   ```bash
   yarn install
   ```

2. Copy the environment template:

   ```bash
   cp .env.example .env
   ```

   On PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

3. From `packages/backend`, connect or create the Convex development deployment:

   ```bash
   npx convex dev
   ```

4. Add the generated deployment name and URLs to `.env`.

5. Start the backend and mobile app in separate terminals:

   ```bash
   yarn dev:backend
   yarn dev:mobile
   ```

You can also run `yarn dev` from the repository root to start all workspace development tasks.

## Environment configuration

The root `.env` provides local CLI and build-time values:

| Variable | Purpose |
| --- | --- |
| `CONVEX_DEPLOYMENT` | Convex development deployment identifier |
| `EXPO_PUBLIC_CONVEX_URL` | Convex client connection URL |
| `EXPO_PUBLIC_CONVEX_SITE_URL` | Convex HTTP actions URL |
| `GOOGLE_MAPS_ANDROID_API_KEY` | Android Maps SDK key used during native builds |
| `GOOGLE_MAPS_IOS_API_KEY` | iOS Maps SDK key used during native builds |
| `EXPO_PUBLIC_ENABLE_PUSH` | Optional client flag that enables push-token registration |

Backend secrets must be configured on the Convex deployment rather than committed to `.env`:

```bash
cd packages/backend
npx convex env set GOOGLE_MAPS_API_KEY your-key
npx convex env set PAYSTACK_SECRET_KEY your-key
npx convex env set TERMII_API_KEY your-key
npx convex env set TERMII_SENDER_ID Velo
```

Restrict native Google Maps keys by Android package/SHA-1 or iOS bundle identifier. Never expose the server-side Google Maps or Paystack secret keys through an `EXPO_PUBLIC_` variable.

## Common commands

Run these from the repository root:

| Command | Description |
| --- | --- |
| `yarn dev` | Start all development tasks |
| `yarn dev:backend` | Start Convex development |
| `yarn dev:mobile` | Start the Expo development server |
| `yarn build` | Run workspace build tasks |
| `yarn lint` | Lint all workspaces |
| `yarn typecheck` | Type-check all workspaces |
| `yarn test` | Run workspace tests |

Useful app-specific commands:

```bash
yarn workspace @bloom/mobile android
yarn workspace @bloom/mobile ios
yarn workspace @bloom/mobile web
yarn workspace @bloom/mobile build:preview:android
yarn workspace @bloom/mobile build:preview:ios
```

## Architecture notes

- Expo Router route groups under `apps/default/app` separate owner, rider, and customer navigation.
- Convex Auth and role guards protect each role-specific experience.
- Convex owns operational data including users, riders, customers, trips, notifications, wallets, payments, subscriptions, and delivery zones.
- Native background tracking publishes rider location while an active delivery is in progress.
- Map helpers provide geocoding, route geometry, distance, duration, and live marker updates.
- The interface supports light and dark system themes and respects reduced-motion accessibility settings.

## Quality checks

Before opening a pull request, run:

```bash
yarn typecheck
yarn test
yarn lint
```

For mobile end-to-end coverage, Maestro flows live in `.maestro/`.

## Releases

Changes are recorded in [CHANGELOG.md](./CHANGELOG.md). Expo Application Services configuration is located in `apps/default/eas.json`.
