# Changelog

All notable project changes are recorded here. Versions follow Semantic Versioning (`MAJOR.MINOR.PATCH`).

## [0.1.0] - 2026-12-22

### Added

- Added Laravel controllers and API routes for menus, orders, inventory, forecasts, purchasing, suppliers, waste records, notifications, and user roles.
- Added React and TypeScript pages for the FRS operational workflows and dashboard.
- Added database migrations for the proposal ERD and class diagram workflows, preserving existing domain tables.
- Added role-aware navigation and local demo account seeding for manager, cashier, kitchen, and purchasing roles.
- Added setup and run instructions for PHP, Composer, PostgreSQL, Laravel, and Vite.
- Added project contribution instructions requiring Semantic Versioning changelog entries and verified GitHub pushes.

### Changed

- Updated the user model and application routes to support roles and verified-email access.
- Clarified that local email verification uses Laravel's log mailer unless a real mail transport is configured.
- Updated Laravel and PHP version requirements and Windows terminal setup guidance.
- Removed the obsolete duplicate SQL schema file in favor of the PostgreSQL schema and Laravel migrations.

## [0.1.1] - 2026-12-22

### Fixed

- Applied the project's frontend formatting rules to the React and TypeScript files reported by CI.
- Fixed PHPStan findings in controller response checks, prediction and order return types, purchase totals, and demo seeder configuration.

## [0.1.2] - 2026-12-22

### Changed

- Synchronized `.env.example` with the project's PostgreSQL connection settings and documented the local demo account password variable without copying local database credentials.

## [0.1.3] - 2026-12-22

### Added

- Added a schema-only PostgreSQL SQL file containing the current application's database structure for partner setup.
- Documented how to import the schema and run Laravel migrations and demo seeding afterward.

## [0.1.2] - 2026-12-22

### Fixed

- Fixed Laravel Pint code style violations across 8 FRS controllers and `routes/web.php` to pass CI formatting checks.
- Increased PHPStan memory limit to `512M` in `composer.json` (`types:check`) to prevent parallel worker out-of-memory crashes under PHP's default `128M` limit.

## [0.2.0] - 2026-12-22

### Added

- Added 16 Eloquent domain models in `app/Models/` aligned with Miro `Class Diagram v1` (`Notification`, `SpecialDay`, `Menu`, `RecipeDetail`, `MenuPrediction`, `Order`, `OrderDetail`, `Ingredient`, `InventoryBatch`, `WasteRecord`, `PurchaseSchedule`, `PurchasePlan`, `PurchaseRecommendation`, `Purchase`, `PurchaseDetail`, and `Supplier`), complete with primary key mappings, attribute casts, Eloquent relationships, and domain methods.
- Added `OrderStatus::canTransitionTo(OrderStatus $target): bool` in `app/Enums/OrderStatus.php` to enforce valid order status transitions (`MENUNGGU -> DIPROSES|BATAL`, `DIPROSES -> SELESAI|BATAL`).
- Added `SpecialDay::isSpecialDay()` integration in `MenuPrediction::jalankanPrediksi()` to reflect the `«use»` dependency between `MenuPrediction` and `SpecialDay`.
- Added `tests/Feature/DomainModelsTest.php` verifying `OrderStatus` transitions and domain model relationships/methods across all FRS entities.

### Changed

- Updated `app/Models/User.php` to include `role` in `#[Fillable]`, cast `role` to `App\Enums\Role`, support `Role` enum in `hasRole()`, and define Eloquent relationships to `Order`, `Notification`, `MenuPrediction`, `PurchasePlan`, `Purchase`, `PurchaseSchedule`, `InventoryBatch`, and `WasteRecord`.
- Retained Laravel Fortify authentication (`login`/`logout`) and string-based ERD primary keys (`menu_id`, `ingredient_id`, `order_id`, etc.) as framework/database technical adaptations rather than overriding existing migrations or auth flows.

## [0.2.1] - 2026-12-22

### Changed

- Updated `config/database.php` default connection fallback from `sqlite` to `pgsql`.
- Updated `phpunit.xml` testing database environment from `sqlite` (`:memory:`) to `pgsql` (`FoodwasteReductionSystem`).
- Updated `.github/workflows/tests.yml` to provision a `postgres:16` service container with health checks, enable `pdo_pgsql` and `pgsql` PHP extensions, and configure PostgreSQL environment variables for `composer setup` and `composer ci:check`.
- Synchronized local `.env` with `.env.example` for PostgreSQL (`DB_CONNECTION=pgsql`, `DB_HOST=127.0.0.1`, `DB_PORT=5432`, `DB_DATABASE=FoodwasteReductionSystem`, `DB_USERNAME=postgres`).
