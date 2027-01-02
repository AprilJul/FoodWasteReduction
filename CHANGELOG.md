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

## [0.1.4] - 2026-12-22

### Changed

- Restyled the application shell, authentication screens, dashboard, and operational pages with the reference's green restaurant operations visual language.
- Added role-specific navigation and dashboard summaries for cashier, kitchen, purchasing, and manager accounts.
- Localized the login and registration forms in Indonesian.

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

## [0.3.0] - 2026-12-22

### Added

- Added generated photographic and brand assets in `public/images/` (`hero-bowl.jpg`, `login-eco-box.jpg`, and 6 menu item photos) along with a shared media/formatting helper (`resources/js/lib/frs-media.ts`) and custom SVG FRS leaf mark (`resources/js/components/frs/frs-leaf-mark.tsx`).
- Added an interactive SVG dual-series area/line chart component (`resources/js/components/frs/prediction-chart.tsx`) comparing actual vs predicted menu sales on the Manager and Kasir dashboards.

### Changed

- Updated `resources/css/app.css`, `AppLogo`, `AppSidebar`, `NavMain`, `NavUser`, and `AppSidebarHeader` to match the forest-green and warm off-white reference UI with role-specific sidebar navigation (including collapsible `Laporan` and `Master Data` groups) for Kasir, Manager, Purchasing Staff, and Kitchen Staff.
- Redesigned `resources/js/pages/welcome.tsx` (Landing Page) with top navigation (`Beranda`, `Fitur`, `Tentang`, `Dampak`, `Login`), hero section with `-32% Food Waste` floating stat badge, and the 3 bottom highlight cards.
- Switched `resources/js/layouts/auth-layout.tsx` to the redesigned split-screen `AuthSplitLayout` with curved forest-green brand panel and localized `login.tsx` and `register.tsx` forms.
- Enriched `app/Http/Controllers/DashboardController.php` with monthly/daily sales, food waste deltas, waste rate, ingredient efficiency, 14-day actual vs predicted series, top waste-risk menus, usable batches, and user notifications, and built dedicated role-specific dashboard views in `resources/js/pages/dashboard.tsx`.
- Redesigned all operational pages (`orders.tsx` as visual Kasir POS with cart/tax/checkout + transaction history/kitchen queue, `purchasing.tsx` as Purchase Plan table with checkboxes/estimates/`Ajukan ke Manager` + approvals/purchases/suppliers tabs, `inventory.tsx` with FEFO expiry countdowns & food waste recording, `menus.tsx` as visual menu catalog + recipe editor, and `forecasts.tsx` with styled prediction output & MAPE evaluation).

## [0.4.0] - 2026-12-26

### Added

- Added `App\Contracts\MenuPredictorInterface` and `App\DTO\PredictionResult` for structured, polymorphic menu demand forecasting.
- Added `App\Services\Forecasting\ExponentialSmoothingPredictor` as the deterministic 56-day baseline prediction system (with `SpecialDay` exclusion and weekday seasonality index).
- Added `App\Services\Forecasting\GeminiMenuPredictor` integrating the Google Gemini Developer API (`gemini-2.5-flash`) via server-side Laravel `Http` client with structured JSON output, bounds validation, baseline comparison metadata, and automatic fallback to the baseline on missing key, timeout, HTTP 429 rate limits, or invalid responses.
- Added `gemini` configuration in `config/services.php` and placeholder environment variables in `.env.example` (no credentials committed).
- Added `tests/Feature/ForecastingPredictionTest.php` covering baseline determinism, `SpecialDay` handling, mocked Gemini integration, and all error/fallback scenarios.

### Changed

- Bound `MenuPredictorInterface` to `GeminiMenuPredictor` in `App\Providers\AppServiceProvider`.
- Refactored `MenuPredictionController::run()` to use `MenuPredictorInterface` via constructor injection and include `meta` baseline comparison details in the JSON response.
- Applied `throttle:15,1` rate limiting middleware to `POST /api/menus/{menuId}/predictions` in `routes/web.php` (PRD NFR-02).

## [0.4.1] - 2026-12-26

### Fixed

- Fixed PostgreSQL `SQLSTATE[23505]` duplicate key error on `menu_predictions_menu_id_tanggal_prediksi_unique` when re-running a prediction for the same `menu_id` and `tanggal_prediksi` by performing an atomic update-or-create inside `DB::transaction` with `lockForUpdate()` in `MenuPredictionController::run()`, preserving the unique constraint and existing `prediction_id`.
- Added double-submit guard and update confirmation message in `resources/js/pages/frs/forecasts.tsx`.
- Added `tests/Feature/MenuPredictionDuplicateTest.php` covering new, repeated, different-date, and different-menu prediction scenarios.

## [0.5.0] - 2026-12-26

### Added

- Added reusable `EmptyState` component (`resources/js/components/frs/empty-state.tsx`) providing contextual explanations, next-step guidance, and relevant CTAs across operational pages.
- Added global scrollbar stability (`scrollbar-gutter: stable`, thin forest-green scrollbar with cross-browser fallbacks), overscroll rubber-band support, motion primitives (`frs-pulse-confirm`, `frs-stage-focus`, `frs-icon-swap`), and `prefers-reduced-motion` support in `resources/css/app.css`.

### Changed

- Updated `Notice` (`resources/js/components/frs/notice.tsx`) with pulse-to-confirm feedback on success and staged entrance on errors.
- Updated `PasswordInput` (`resources/js/components/password-input.tsx`) with blur-based icon crossfade transitions and `Button` (`resources/js/components/ui/button.tsx`) with `ease-in-out` micro-interaction feedback.
- Removed rounded pill text backgrounds and deduplicated header/hero CTAs (`Login` and `Dashboard`) in `resources/js/pages/welcome.tsx`.
- Replaced non-informative empty states and deduplicated empty-state create CTAs across `menus.tsx`, `inventory.tsx`, `orders.tsx`, `forecasts.tsx`, and `purchasing.tsx`.

## [0.5.1] - 2026-12-26

### Fixed

- Fixed input focus ring colliding with field labels by adding `.frs-field-label` (`flex flex-col gap-2`) in `resources/css/app.css` and replacing broken `space-y-1.5` on `<label>` elements wrapping raw text nodes and inputs across `dashboard.tsx`, `forecasts.tsx`, `inventory.tsx`, `menus.tsx`, and `purchasing.tsx`.
- Fixed optical centering of native dropdown/select chevron buttons by styling `.frs-select` and adding `.frs-select-compact` with `appearance-none`, custom chevron SVG positioned at `right 0.875rem center`, and balanced `pl-3.5 pr-10` padding across toolbar period selectors, role selectors, and form selects.
- Improved optical centering and hit-target alignment in shared UI components (`input.tsx`, `select.tsx`, `button.tsx`, `password-input.tsx`, `page-heading.tsx`, `dialog.tsx`, and `dropdown-menu.tsx`).

## [0.6.0] - 2026-12-27

### Removed — Feature Removal: Appearance (Dark Mode)

- Removed the Appearance (Light Mode / Dark Mode) settings feature, including route `settings/appearance`, middleware `App\Http\Middleware\HandleAppearance`, cookie exception `appearance` in `bootstrap/app.php`, settings navigation item in `resources/js/layouts/settings/layout.tsx`, and files `resources/js/pages/settings/appearance.tsx`, `resources/js/components/appearance-tabs.tsx`, `resources/js/hooks/use-appearance.tsx`, and `resources/js/routes/appearance/index.ts`.
- Cleaned all Dark Mode implementations from `resources/views/app.blade.php`, `resources/js/app.tsx`, `resources/css/app.css`, `resources/js/components/ui/sonner.tsx`, `resources/js/components/two-factor-setup-modal.tsx`, and all `dark:` Tailwind utility classes across `resources/js/`.
- Standardized the application to exclusively use Light Mode (`color-scheme: light`) without system dark mode detection or theme switching.
- Updated `context-for-ai-agent/design.md` to remove Dark Mode color tokens and rules so documentation reflects Light Mode exclusively.

## [0.7.0] - 2026-12-27

### Added

- Added Manager-approved Forgot Password workflow (`PasswordResetRequest` model, `password_reset_requests` migration, and `PasswordResetRequestController`) with `PENDING`/`APPROVED`/`REJECTED`/`COMPLETED` states, Manager in-app notifications, 60-minute approval expiry, 6-digit email OTP ownership verification (15-minute expiry), single-use SHA-256 reset token, rate limiting (`throttle:5,1`), and JSON audit logging.
- Added `PasswordResetRequestsPanel` (`resources/js/components/frs/password-reset-requests-panel.tsx`) on the Manager Dashboard to review, approve, or reject incoming password reset requests (blocking self-approval and non-Manager access at the backend).
- Added unique index migration (`2026_12_27_000001_add_unique_index_to_users_name.php`) and `Rule::unique(User::class, 'name')` validation in `ProfileValidationRules`.
- Added `tests/Feature/AuthWorkflowOverhaulTest.php` covering `name`-based login, unique `name` registration, Manager-approved Forgot Password end-to-end flow, self-approval prevention, and single-use token invalidation.

### Changed

- Changed login identity from `email` to `name` in `config/fortify.php` (`username => 'name'`, `lowercase_usernames => false`) and `resources/js/pages/auth/login.tsx`, while retaining `email` for verification and password recovery and preserving Passkey authentication.
- Restricted supported authentication methods to **Password** and **Passkey** only by disabling Fortify `twoFactorAuthentication` and `resetPasswords` in `config/fortify.php`, removing 2FA UI from `resources/js/pages/settings/security.tsx`, and cleaning `SecurityController` and `FortifyServiceProvider`.
- Converted Profile → Security password verification from a separate redirect page into a centered modal dialog (`Verifikasi Identitas`) in `resources/js/pages/settings/security.tsx` with show/hide password toggle, inline validation errors, and Cancel/Verify actions.
- Updated `resources/js/pages/auth/forgot-password.tsx` to implement the 3-step Manager-approved + email OTP recovery flow and updated `context-for-ai-agent/design.md` with the new authentication and security specifications.

## [0.7.1] - 2026-12-27

### Changed

- Redesigned the landing page (`resources/js/pages/welcome.tsx`) following the editorial reference composition (3-column symmetric header, full-bleed display-typography hero centerpiece with single primary CTA, 2-column core capabilities split, 4-card asymmetric RBAC role showcase with featured Manager card, and 3-step numbered operational workflow) using FRS Light Mode design tokens and verified implemented capabilities without fabricated metrics or duplicate CTAs.
- Updated `context-for-ai-agent/design.md` to document the new landing page structure.

## [0.7.2] - 2026-12-27

### Changed

- Replaced the hero image in `resources/js/pages/welcome.tsx` with a transparent-background bowl cutout (`public/images/hero-bowl-transparent.png`), lifted and optically centered over the hero display typography with an object drop-shadow.
- Unified all 4 role cards in Section 3 of `resources/js/pages/welcome.tsx` to share the Manager active state (`#1f5a37` bottom panel, soft `#ebf2e9` icon box, subtle elevation) on hover, focus-visible, and active states with smooth `200ms ease-in-out` transitions and zero layout shift.

## [0.8.0] - 2026-12-27

### Added

- Added `App\Http\Middleware\EnsureUserHasRole` (registered as `role` middleware alias in `bootstrap/app.php`) and role path-authority helpers (`defaultDashboardRoute()`, `allowedPagePaths()`, `canAccessPath()`) in `App\Enums\Role` to enforce strict role-based page access with loop-safe redirection back to the previous allowed page or the user's role dashboard.
- Added Inertia `flash` (`error`, `success`) shared props in `HandleInertiaRequests` and global flash notice rendering in `resources/js/layouts/app/app-sidebar-layout.tsx`.
- Added `tests/Feature/RoleBasedUxAndRbacTest.php` covering page-level RBAC redirects, loop safety, strict backend API authorization across all four roles, Manager-to-Purchasing approval notifications, approved-plan PO enforcement, and mandatory batch/expiry validation on goods receipt.

### Changed

- Applied `role` middleware to all FRS Inertia page routes in `routes/web.php` (`menus`, `orders`, `inventory`, `purchasing`, `forecasts`) and tightened backend API authorization across `OrderController`, `InventoryBatchController`, `IngredientController`, `WasteRecordController`, `MenuController`, `MenuPredictionController`, `PurchasePlanController`, `PurchaseRecommendationController`, `PurchaseController`, `SupplierController`, and `SpecialDayController`.
- Updated `PurchasePlanController::approve()` to notify all `PURCHASING_STAFF` users upon Manager approval, restricted Purchasing Staff plan queries to `DISETUJUI` plans, and required an approved `purchase_plan_id` when recording Purchase Orders.
- Specialized sidebar navigation (`resources/js/components/app-sidebar.tsx`) and operational page views (`orders.tsx`, `inventory.tsx`, `purchasing.tsx`) for Manager, Kitchen Staff, Purchasing Staff, and Kasir, including mandatory Batch Number and Expiry Date inputs in Purchasing Staff's Goods Receiving form.
- Updated `context-for-ai-agent/design.md` Section 3.3 with the updated role-based navigation and authority map.

## [0.8.1] - 2026-12-27

### Changed

- Added optional `showCloseButton` prop (default `true`) to `DialogContent` in `resources/js/components/ui/dialog.tsx` and hid the top-right close (`×`) button on the `Verifikasi Identitas` modal in `resources/js/pages/settings/security.tsx` since a dedicated `Batal` button is already provided.

## [0.8.2] - 2026-12-27

### Fixed

- Fixed Security Popup (`Verifikasi Identitas`) redirecting to `/dashboard` instead of `/settings/security` after first-time password confirmation by recording the current page's intended URL in `SecurityController::edit()` when unconfirmed and customizing Fortify's `PasswordConfirmedResponse` in `App\Providers\FortifyServiceProvider` to restore `url.intended` (with safe same-host `Referer` fallback before falling back to Fortify's default redirect).
- Added regression tests in `tests/Feature/Settings/SecurityTest.php` verifying first-time confirmation redirect to `/settings/security`, wrong-password handling, valid session persistence without re-prompting, and intended URL preservation for other pages.

## [0.9.0] - 2026-12-28

### Changed

- Refactored `app/Http/Controllers/Controller.php` (`abstract class Controller`) to provide `protected function authorizeRoles(Request $request, Role ...$roles): void` and added `User::hasAnyRole(Role|string ...$roles): bool` in `app/Models/User.php`, eliminating repetitive role-check boilerplate across 13 controllers and `EnsureUserHasRole` middleware without altering authorization behavior.
- Extracted `PurchaseRecommendation::calculateRelativeDifference()` in `app/Models/PurchaseRecommendation.php` to deduplicate relative-difference calculations shared by `PurchasePlanController::withoutMajorRevision()` and `PurchaseRecommendationController::relativeDifference()`.
- Extracted `PurchaseScheduleController::CYCLE_LENGTH_DAYS` private constant to eliminate duplicated schedule-to-cycle-length mappings in `store()` and `update()`.

### Removed

- Removed unused dead code `app/Http/Requests/Settings/TwoFactorAuthenticationRequest.php` left over from the earlier 2FA removal.

## [0.10.0] - 2026-12-28

### Added

- Added 20 dedicated `final` `FormRequest` classes under `app/Http/Requests/` (`Auth`, `Forecasting`, `Ingredients`, `Inventory`, `Menus`, `Orders`, `SpecialDays`, `Suppliers`, `Users`, `Waste`) to replace inline controller validation across 10 non-purchasing controllers (Issue #8).
- Added `Order::cekKekuranganBahan()` in `app/Models/Order.php` to compute detailed ingredient shortages inside the domain model.
- Added `tests/Feature/OrdersAndInventoryDelegationTest.php` covering domain model delegation for orders, FEFO stock reduction, batch usability, waste recording, and `FormRequest` validation.

### Changed

- Delegated FEFO stock reduction, usable stock/batch checks, order status transitions, and waste stock deduction from `OrderController`, `IngredientController`, `InventoryBatchController`, and `WasteRecordController` to Domain Models (`Order`, `Ingredient`, `InventoryBatch`, `WasteRecord`) with `DomainException` mapped to HTTP `422` (Issue #4).
- Tightened `OrderStatus::canTransitionTo()` so `DIPROSES` orders can only transition to `SELESAI` (disallowing `DIPROSES -> BATAL`), and added row-level `lockForUpdate()` inside `Order::prosesPesanan()` to prevent concurrent double-deduction.
- Applied `final` modifier to leaf Fortify action classes `CreateNewUser` and `ResetUserPassword` (Issue #8).

## [0.10.1] - 2026-12-29

### Changed

- Extracted dashboard metric queries and dashboard data preparation from `DashboardController` into `DashboardMetricsService` (Issue #7). The controller now delegates data assembly and renders the Inertia page.
- Applied Pint's required end-of-file formatting to both dashboard refactor PHP files after CI reported the style issue.

## [0.10.2] - 2026-12-29

### Changed

- Delegated purchase recommendation creation and approval updates, purchase plan creation and state transitions, revision evaluation, and purchase recording to the `PurchaseRecommendation`, `PurchasePlan`, and `Purchase` domain models (Issue #5). Controllers retain request validation, role authorization, and response formatting.

## [0.10.3] - 2026-12-29

### Fixed

- Corrected Pint import ordering and PHPDoc alignment in the purchasing domain refactor files after CI reported style violations.

## [0.10.4] - 2026-12-30

### Fixed

- Fixed hardcoded purchase schedule day validation in `app/Http/Controllers/PurchaseScheduleController.php` (`store()` and `update()`) that previously only allowed `MINGGU`, `RABU`, and `JUMAT`, violating PRD **FR-REC-03** (Issue #30).
- Expanded `PurchaseScheduleController::CYCLE_LENGTH_DAYS` to cover all seven weekdays (`SENIN`, `SELASA`, `RABU`, `KAMIS`, `JUMAT`, `SABTU`, `MINGGU`), derived day validation from `Rule::in(array_keys(self::CYCLE_LENGTH_DAYS))`, and supported optional custom `panjang_siklus_hari` overrides (`1–31` days).
- Updated the purchase schedule selector and subtitle in `resources/js/pages/frs/purchasing.tsx` so managers can choose any day of the week (`Senin` through `Minggu`).
- Added feature tests in `tests/Feature/PurchaseScheduleTest.php` verifying creation and updates across all seven weekdays, custom cycle lengths, and HTTP `422` validation errors for invalid day names.

## [0.10.5] - 2026-12-30

### Fixed

- Updated the default application title suffix from `- Laravel` to `- FRS` across `resources/js/app.tsx`, `resources/views/app.blade.php`, `config/app.php`, and `.env.example` (Issue #29).
- Standardized mixed English/Indonesian UI copy to Indonesian across passkey authentication (`resources/js/components/passkey-verify.tsx`, `manage-passkeys.tsx`, `passkey-register.tsx`, `passkey-item.tsx`), the user dropdown menu (`resources/js/components/user-menu-content.tsx`), and settings pages (`resources/js/layouts/settings/layout.tsx`, `resources/js/pages/settings/profile.tsx`, `resources/js/pages/settings/security.tsx`, `resources/js/components/delete-user.tsx`).
- Fixed spelling inconsistency in the Kitchen Staff sidebar (`resources/js/components/app-sidebar.tsx`) from `Stok & Kadaluwarsa` to the standard KBBI spelling `Stok & Kedaluwarsa`.
- Removed nested `<main>` landmarks inside authenticated pages (`resources/js/pages/dashboard.tsx` and `resources/js/pages/frs/{forecasts,inventory,menus,orders,purchasing}.tsx`) so only the layout's `<SidebarInset>` `<main>` landmark is rendered per page.
- Added `id` and `name` attributes to form fields in `resources/js/pages/dashboard.tsx` and `resources/js/pages/frs/forecasts.tsx` to resolve browser accessibility/autofill warnings.

## [0.10.6] - 2026-12-31

### Changed

- Updated `.github/workflows/tests.yml` to use `runs-on: ubuntu-22.04` instead of `ubuntu-latest` to avoid runner queue stalls on GitHub-hosted `ubuntu-24.04` pools.

## [0.10.7] - 2026-12-31

### Fixed

- Fixed unreachable Master Bahan Baku tab and ingredient creation flow in `resources/js/pages/frs/inventory.tsx` caused by hardcoded `const isManager = false;` (Issue #25).
- Enabled `MANAGER` access to `/inventory` in `routes/web.php` and `App\Enums\Role::allowedPagePaths()`, added `Master Bahan Baku` (`/inventory?tab=master`) to the Manager sidebar in `resources/js/components/app-sidebar.tsx`, and defaulted Managers to the `master` tab on `/inventory`.
- Added ingredient editing (`PATCH /api/ingredients/{id}`) alongside creation (`POST /api/ingredients`) in `resources/js/pages/frs/inventory.tsx` with form `id`/`name` attributes.
- Updated `tests/Feature/RoleBasedUxAndRbacTest.php` to verify Manager `/inventory` access, Master Ingredient create/update flows, and `403 Forbidden` enforcement for non-Manager roles.

## [0.10.8] - 2026-12-31

### Fixed

- Added missing `Menu & Resep` (`/menus`) and `Manajemen Pengguna` (`/dashboard?tab=users`) navigation items to the `MANAGER` sidebar in `resources/js/components/app-sidebar.tsx` so both manager pages are directly reachable from the sidebar (Issue #24).

## [0.10.9] - 2026-12-31

### Fixed

- Rendered the `NotificationsCard` panel on the `MANAGER` dashboard in `resources/js/pages/dashboard.tsx` when visiting `/dashboard?tab=notifications` (and when notifications exist on the default dashboard), enabling Managers to view operational notifications and mark them as read via `PATCH /api/notifications/{id}/read` (Issue #23).
- Added a `Notifikasi` (`/dashboard?tab=notifications`) navigation item to the `MANAGER` sidebar in `resources/js/components/app-sidebar.tsx`.
- Added a feature test in `tests/Feature/RoleBasedUxAndRbacTest.php` verifying Manager notification props on `/dashboard?tab=notifications` and recipient-scoped mark-as-read behavior.

## [0.10.10] - 2026-12-31

### Fixed

- Added a dedicated `Laporan Operasional` (`FR-RPT-01`) view for `MANAGER` when opening `/dashboard?tab=reports` in `resources/js/pages/dashboard.tsx`, replacing the duplicate Dashboard render with period-over-period sales and food waste comparisons, tabular actual-vs-predicted sales breakdowns, expiring batch risk summaries, procurement recommendation summaries, and a printable report action (`Cetak Laporan`) (Issue #22).

## [0.10.11] - 2026-12-31

### Fixed

- Updated the Manager Dashboard `Lihat Inventori` CTA in `resources/js/pages/dashboard.tsx` to navigate directly to `/inventory?tab=stock` (read-only FEFO batch view) now that `MANAGER` has read-only stock access on `/inventory`, and expanded the batch table to full width when batch receiving is hidden for non-Purchasing roles in `resources/js/pages/frs/inventory.tsx` (Issue #21).
- Added explicit assertions in `tests/Feature/RoleBasedUxAndRbacTest.php` confirming Manager access to `/inventory?tab=stock` and `GET /api/inventory-batches` while `POST /api/inventory-batches` remains `403 Forbidden`.

## [0.10.12] - 2026-12-31

### Fixed

- Fixed HTML5 `min`/`step` validation conflict (`min="0.0001"` with `step="0.01"`) on the Food Waste quantity input in `resources/js/pages/frs/inventory.tsx` and the Purchase Order quantity input in `resources/js/pages/frs/purchasing.tsx` by setting `step="any"`, allowing normal decimal and integer quantities (e.g. `0.2`, `0.5`, `1`, `2.5`) to submit without browser validation errors (Issue #19).

## [0.10.13] - 2027-01-01

### Fixed

- Isolated automated test database configuration in `phpunit.xml` and `.github/workflows/tests.yml` to `FoodwasteReductionSystem_testing` and documented it in `README.md` (Issue #20).
- Validated usable ingredient stock availability on order creation (`POST /api/orders`) via `Order::cekKekuranganBahan()`, returning HTTP 422 with shortage details and rolling back when stock is insufficient (Issue #26).
- Aligned role-based empty state copy and action labels in `resources/js/pages/frs/purchasing.tsx` so Purchasing Staff is not directed to hidden tabs/forms and Manager sees `Buat Purchase Plan` instead of `Ajukan ke Manager` (Issue #27).
- Added server-side status/search filtering and frontend pagination controls to the Order History tab in `OrderController::index()` and `resources/js/pages/frs/orders.tsx`, displaying the total order count instead of capping at 20 items (Issue #28).

## [0.10.14] - 2027-01-01

### Changed

- Improved `ExponentialSmoothingPredictor` and `MenuPrediction::jalankanPrediksi()` to avoid cold-start zero-padding before a menu's first recorded sale within the 56-day window and apply empirical-Bayes shrinkage (`count / (count + 2)`) on the weekday index, reducing out-of-sample walk-forward MAE/RMSE/MAPE on sparse histories.
- Fixed apples-to-apples comparison on the dashboard `Prediksi vs Aktual Penjualan Menu` chart in `DashboardMetricsService` so actual sales are compared against the same set of predicted menus, and added `chartSummary` accuracy metrics and plain-Indonesian interpretation.
- Simplified technical Machine Learning terminology (`Parameter Alpha`, `Level Smoothing`, `Indeks Hari`, `Evaluasi Akurasi (MAPE)`, `Prediksi (ML)`) into user-friendly Indonesian labels with contextual explanations and non-guarantee estimate notes in `resources/js/pages/frs/forecasts.tsx`, `resources/js/components/frs/prediction-chart.tsx`, and `resources/js/pages/dashboard.tsx`.

## [0.10.15] - 2027-01-01

### Added

- Added `PATCH /api/menus/{menuId}/recipes/{recipeDetailId}` (`MenuController::updateRecipe`) and `DELETE /api/menus/{menuId}/recipes/{recipeDetailId}` (`MenuController::deleteRecipe`) with database transactions, validation, and duplicate-ingredient prevention in `addRecipe()`, plus feature tests in `tests/Feature/MenuRecipeManagementTest.php`.
- Added inline recipe composition editing (add without duplicates, edit quantity with unit & validation, and delete with confirmation) on the right-hand recipe panel in `resources/js/pages/frs/menus.tsx`.

### Changed

- Made the four KPI cards on `resources/js/pages/frs/inventory.tsx` (`Total Bahan Tersedia`, `Batch Menipis`, `Hampir Kedaluwarsa`, `Total Food Waste Tercatat`) interactive filter controls with clear active indicators, and enabled read-only `GET /api/waste-records` access for `PURCHASING_STAFF` in `WasteRecordController::index()`.
- Removed the redundant `Lihat Resep` button from menu cards in `resources/js/pages/frs/menus.tsx` while preserving full-card click navigation and clear interactive affordance.

## [0.10.16] - 2027-01-01

### Changed

- Applied global tabular figures (`font-variant-numeric: tabular-nums` and `font-feature-settings: 'tnum' 1`) in `resources/css/app.css` across `html`, `body`, form controls, tables, and SVG elements so all numeric values align consistently throughout the application.

## [0.10.17] - 2027-01-01

### Fixed

- Added a dedicated `Jadwal Pembelian` tab for `MANAGER` in `resources/js/pages/frs/purchasing.tsx` with 7-day schedule creation (`POST`), active-status toggle (`PATCH`), and deletion (`DELETE`), removing the unreachable dead-code schedule form inside the Purchasing Staff suppliers tab (Issue #40).
- Replaced the unauthorized `Ajukan ke Manager` (`POST /api/purchase-plans`, HTTP 403) panel on the `PURCHASING_STAFF` dashboard in `resources/js/pages/dashboard.tsx` with an `approvedPlans` summary (`Rencana Pembelian Disetujui`) powered by `DashboardMetricsService` linking directly to `/purchasing?tab=purchases` (Issue #41).
- Marked `Purchase Plan Disetujui` as required in the Purchase Order form in `resources/js/pages/frs/purchasing.tsx` to match `PurchaseController::store()` validation (Issue #42).
- Added a date picker (`min={today}`) with automatic clamping to at least today on Manager Purchase Plan approvals in `resources/js/pages/frs/purchasing.tsx` so plans with past suggested dates can be approved without HTTP 422 errors (Issue #43).

## [0.10.18] - 2027-01-02

### Fixed

- Returned HTTP `422` instead of an unhandled `SQLSTATE[23001]` HTTP `500` error when deleting a menu still referenced by `order_details` in `MenuController::destroy()` (Issue #32).
- Updated `Order::cekKekuranganBahan()` and `OrderController::store()` to subtract ingredient allocations from other pending `MENUNGGU` orders under row-level ingredient locks, preventing concurrent or sequential stock overselling (Issue #33).
- Fixed `ExponentialSmoothingPredictor::predict()` and `MenuPrediction::jalankanPrediksi()` to query and iterate over the full 56-day historical window (`subDays(56)` to `subDay()`) and exclude target-day sales from the empty-history check (Issue #34).
- Added `Y-m-d` date validation to `SpecialDayController::isSpecialDay()` so invalid date strings return HTTP `422` instead of PostgreSQL `SQLSTATE[22007]` HTTP `500` (Issue #35).
- Enforced uniqueness of `hari_pembelian` in `PurchaseScheduleController::store()` and `update()` to prevent duplicate purchase schedules for the same weekday (Issue #36).
- Blocked Manager self-demotion and last-active-manager removal in `UserRoleController::update()` to prevent administrative lockout (Issue #37).
- Normalized waste, usable stock, and monthly purchase quantities across units (`g`/`gr`/`gram`/`ml` → `/1000`, `mg` → `/1000000`, `ons` → `/10`) in `DashboardMetricsService` so dashboard `kg` metrics no longer sum incompatible units raw (Issue #38).
- Excluded cancelled (`BATAL`) orders from `summary.ordersToday` in `DashboardMetricsService` for consistency with `salesToday` (Issue #39).
- Added regression tests covering Issues #32–#39 in `tests/Feature/BackendBugFixesTest.php`.

## [0.10.19] - 2027-01-02

### Fixed

- Blocked `DELETE /api/purchase-schedules/{id}` with HTTP `422` in `PurchaseScheduleController::destroy()` when the schedule is still referenced by `purchase_recommendations`, preventing `cascadeOnDelete()` from wiping historical or approved recommendation records (Issue #45).
- Blocked `DELETE /api/menus/{menuId}/recipes/{recipeDetailId}` with HTTP `422` in `MenuController::deleteRecipe()` when attempting to remove the last recipe ingredient of a menu that still has pending `MENUNGGU` orders (Issue #46).
- Added regression tests for Issues #45 and #46 in `tests/Feature/BackendBugFixesTest.php`.

## [0.11.0] - 2027-01-02

### Added

- Added `is_active` column migration (`2027_01_02_000001_add_is_active_to_purchase_plans_table.php`) and scheduled Artisan command `purchase-plans:deactivate-expired` (`Asia/Jakarta` / WIB) to automatically deactivate expired Purchase Plans while preserving them as history (CR-003).
- Added Manager Purchase Plan editing (`PUT`/`PATCH /api/purchase-plans/{planId}`, `PurchasePlan::perbaruiPlan()`) within database transactions with `afterCommit` update notifications (`"Manager telah melakukan pembaruan terhadap purchasing plan #ID"`) sent strictly to `PURCHASING_STAFF` (CR-003).
- Added `DELETE /api/recommendations/{recommendationId}` (`PurchaseRecommendationController::destroy()`) with confirmation UI for Manager to remove draft ingredients before saving a Purchase Plan (CR-003).
- Added feature tests for CR-002 and CR-003 in `tests/Feature/NotificationRbacTest.php` and `tests/Feature/PurchasePlanChangeRequestTest.php`.

### Changed

- Restricted in-app notifications (`NotificationController`, `DashboardMetricsService`, `PurchasePlan`, `app-sidebar.tsx`, `dashboard.tsx`) strictly to `PURCHASING_STAFF`, removing notification triggers, endpoints, and UI panels from `MANAGER`, `KITCHEN_STAFF`, and `KASIR` roles (CR-002).
- Replaced preset period dropdowns with flexible calendar date pickers (`periode_mulai` ≤ `periode_selesai`), removed all AI recommendation cost estimates, enabled auto-approval on Purchase Plan creation, and enforced read-only Purchasing Staff access on `resources/js/pages/frs/purchasing.tsx` (CR-003).
- Removed the read-acknowledgement button from the notifications panel in `resources/js/pages/dashboard.tsx` while keeping backend read-tracking intact (CR-003).

## [0.11.1] - 2027-01-02

### Fixed

- Normalized mixed-unit (`g`/`gr`/`gram`/`ml` → `/1000`, `mg` → `/1000000`, `ons` → `/10`) food waste quantities in the `Total Food Waste Tercatat` KPI card in `resources/js/pages/frs/inventory.tsx` to match `DashboardMetricsService` (Issue #47).

## [0.12.0] - 2027-01-02

### Added

- Added `DELETE /api/ingredients/{ingredientId}` (`IngredientController::destroy()`) restricted to `MANAGER` with foreign-key reference checks returning HTTP `422` when an ingredient is still linked to recipes, batches, purchases, recommendations, or waste records, plus a delete action button in `resources/js/pages/frs/inventory.tsx` (Issue #53).
- Added regression tests covering Issues #48, #49, #50, #53, #55, and #58 in `tests/Feature/AssignedIssuesResolutionTest.php`.

### Changed

- Removed the `Dashboard` navigation item for `KASIR` in `resources/js/components/app-sidebar.tsx`, updated `Role::KASIR` default route and allowed paths to `/orders`, redirected `KASIR` requests on `/dashboard` to `/orders` in `DashboardController`, and configured role-aware login redirection in `FortifyServiceProvider` (Issue #55).
- Hardened `PURCHASING_STAFF` Purchase Plan visibility and authorization by hiding `plansPending` from Purchasing Staff metrics in `DashboardMetricsService` alongside server-side `DISETUJUI`-only filtering and `403` enforcement in `PurchasePlanController` (Issue #58).

### Fixed

- Aligned `GeminiMenuPredictor::buildContext()` to query the strictly historical 56-day sales window (`subDays(56)` to `subDay()`), bounded `waste_records` to `[t-30, t-1]`, and normalized mixed ingredient units (`g`/`gr`/`gram`/`ml`/`mg`/`ons`) before serializing prompt context (Issue #48).
- Updated `DashboardMetricsService::forUser()` Prediction vs Actual aggregation to filter strictly `SELESAI` orders, pair actual sales per `(date, menu_id)` on each predicted day, and include zero-valued predictions in `comparedDays`, `avgAbsError`, and `avgPctError` (Issue #49).
- Guarded `ExponentialSmoothingPredictor::predict()` and `MenuPrediction::jalankanPrediksi()` to throw a `ValidationException` when all completed historical sales within the 56-day window fall on `SpecialDay` dates (Issue #50).
