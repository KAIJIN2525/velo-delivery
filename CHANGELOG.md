# Changelog

All notable changes to Velo are documented in this file.

This project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and uses semantic versioning for published releases.

## [Unreleased]

### Added

- Shared Reanimated tab feedback for owner, rider, and customer navigation.
- Spring-based toast entrances, animated toast removal, and smooth stack reflow.
- Animated confirmation overlays and dialog-card entrances.
- System reduced-motion support for newly added interface animations.
- Project-specific setup, architecture, environment, and product documentation.

### Changed

- Replaced the generic Bloom monorepo template README with Velo documentation.
- Improved route previews with endpoint markers, on-route ETA presentation, and trimmed route geometry.
- Improved live map marker movement and camera behavior.
- Updated rider profile presentation to use real account values and handle long content.

### Fixed

- Prevented route previews from freezing when route data loads.
- Ensured both pickup and drop-off coordinates resolve before rendering dispatch routes.
- Allowed selected addresses to wrap instead of being truncated.

## [1.0.0] - 2026-06-12

### Added

- Initial Velo delivery platform for owners, riders, and customers.
- Role-based authentication and navigation.
- Trip creation, assignment, status management, and delivery history.
- Live rider and delivery tracking with background location updates.
- Owner dashboards, fleet management, customer management, and operational reports.
- Customer order tracking and saved addresses.
- Rider wallet and payout workflows.
- Paystack payments and subscription management.
- Push notification and SMS integration foundations.
- Android, iOS, and web targets through Expo.
