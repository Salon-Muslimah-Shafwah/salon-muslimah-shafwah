# Codex Agent Instructions — Salon Muslimah Shafwah

## Objective
Build a production-oriented, full-stack salon management web application named **Salon Muslimah Shafwah**. It serves one women-only salon (single business, no multi-tenancy), with:

1. A premium customer website for browsing services, registering, managing membership, and reserving appointments.
2. An operational admin dashboard for reservations, POS/transactions, customer CRM, memberships, staffing, inventory, and reporting.

**Implement actual, connected functionality; do not stop at a plan, static prototype, mock dashboard, or decorative buttons.** Favor practical maintainability for a small Indonesian business; avoid overengineering.

## Required stack
- **Next.js App Router**, **TypeScript (strict)**.
- **PostgreSQL** with **Prisma ORM** and versioned migrations.
- **Tailwind CSS**, **shadcn/ui**, **Lucide React**.
- **Auth.js** for authentication; server-enforced RBAC.
- **Axios** for all browser-to-application HTTP requests and any server-side calls to external HTTP APIs (do not use raw `fetch` for these requests). Create a reusable typed Axios client in `src/lib/axios.ts` (or an equivalent well-named file). Configure `baseURL`, reasonable timeout, common headers, consistent error normalization, and an interceptor strategy. Do not leak secrets or server tokens to the browser. Avoid using Axios just to call your own API from Server Components/Server Actions when direct server service/data access is better; call the service or Prisma server-side instead. Next.js internals or framework-managed requests are exempt.
- **React Hook Form + Zod** for forms/validation.
- **Recharts** for analytics; **date-fns** for dates.
- **npm** for dependencies and scripts. Use `npm install`, `npm run <script>`, and `npm test`. Track `package-lock.json` and use `npm ci` for reproducible installs; do not introduce another package manager or its lockfile.
- Prefer current stable compatible releases; inspect existing project versions before installing or upgrading.

## Language, currency, and design
- All visible copy and validation messages: **Bahasa Indonesia**.
- Currency: **IDR/Rupiah**, stored as integer amounts (not float).
- Timezone: **Asia/Jakarta**. Handle date/time storage and display carefully (store instants in UTC where appropriate).
- Visual direction: expressive, feminine, welcoming, and responsive. The landing page uses **deep green**, **pink**, and **purple/lilac**, as explicitly requested by the owner. Keep readable contrast and prominent treatment photography.
- Follow [docs/design.md](docs/design.md) for the researched visual direction and UX decisions. Keep the treatment photograph, editorial typography, readable service menu, and distinct section compositions. Verify mobile layouts and real interactions in the browser; do not add invented testimonials, statistics, or decorative controls.
- Customer website should feel like a beauty/wellness brand. Admin should be practical and dense enough for staff: sidebar, top bar, tables, search/filter, forms, dialogs, toasts, loading/empty/error states. Accessibility (labels, focus, contrast, keyboard interactions) matters.
- The women-only positioning is a business constraint; protect client privacy and avoid unnecessary sensitive data.

## Roles and authorization
- `OWNER`: unrestricted business management, analytics, staff/accounts, settings.
- `ADMIN` / `CASHIER`: reservations, customers, POS, payments, day-to-day operations. Access to sensitive reports only if granted by clear policy.
- `STAFF` / `THERAPIST`: assigned schedules and service progress only, no sensitive financial reports.
- `CUSTOMER`: own profile, bookings, invoices/history, membership and points.

Implement secure password hashing or Auth.js-compatible credential/provider strategy, sessions, protected routes, server-side permission checks for **every** read and mutation, and ownership checks for customer records. Hiding navigation items is not authorization.

## Features — customer website
### Public pages
- Home: hero, benefits, featured treatments, CTA to reserve, testimonials, contact, operating hours, footer.
- About / contact details, optional gallery.
- Services: category, name, description, duration, price, image, active status; data from DB (not hardcoded).
- Responsive reservation flow: service(s) -> date -> available time -> therapist (optional/auto) -> review -> confirm.

### Authenticated customer area
- Register/login, edit own profile, view upcoming and past appointments, cancel/reschedule within policy, see transaction history and printable invoices where permitted, membership tier and loyalty-point ledger.
- For walk-in customers, allow staff to create a customer record without requiring online registration, and safely link records to an account later.

## Features — admin
### Dashboard
- Today's sales, bookings, completed services, upcoming bookings, total/new customers, members, popular treatments.
- Historical revenue and booking charts, all calculated from real persisted data.

### Reservations
- List, calendar and day view, searchable filters, create walk-in/phone/online bookings, assign therapist, reschedule, check-in, status updates.
- States: `PENDING`, `CONFIRMED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `NO_SHOW`.
- Check opening hours, staff shifts, time off, treatment eligibility, duration, buffers, and slot capacity.
- **Never allow conflicting bookings**, including concurrent requests. Use a PostgreSQL-backed concurrency-safe strategy (transactional locking/constraints or an equivalent rigorously verified method), not client-only validation.
- If reservations contain multiple services, store explicit service lines and compute intervals consistently.

### Point of sale / transactions
- Walk-in sales and sales converted from completed reservations; services and retail products; itemized cart, discounts, optional configurable taxes/fees, tendered cash, change, and payment states.
- Payment methods initially: `CASH`, `BANK_TRANSFER`, `QRIS_MANUAL` (the last is manually verified; **do not claim an integrated QRIS gateway**).
- Unique invoice numbers, print-friendly receipt/invoice, transaction history, date range, filter and CSV export.
- Refund/void flow with reason, authorization, auditable reversal of stock/points/payments as applicable.
- Preserve a snapshot of item names, unit prices, discounts and taxes on each sale item.
- All money arithmetic stays integer-based and is recalculated on the server; never trust client-submitted totals.

### Customers (CRM)
- Name, phone/WhatsApp, optional email, join date, membership, visit and purchase history, amount spent, practical service notes.
- Search, filters, customer details, deduplication considerations, privacy-aware permissions.

### Membership and loyalty
- Configurable tiers, seeded as `REGULAR`, `SILVER`, `GOLD`; configurable benefits/discounts, earning and redemption rules, duration and eligibility.
- Points accrued only on eligible **paid** purchases; points use a tamper-resistant, append-only ledger and are reversed on refunds. Prevent double-credit and negative balances via idempotency and DB transactions.
- Transaction-specific membership benefit snapshots and basic audit history.

### Staff and services
- Staff accounts, roles, specialties, working hours, days off, therapist assignment, service eligibility.
- Service categories and CRUD: name, description, price, duration, image, active/inactive state. Use soft-disable rather than destructive deletion when history exists.

### Inventory
- Products, SKU, cost, sale price, current stock, low-stock threshold, stock movement records and alerts. Reduce stock on successfully completed product sales; reconcile refunds and cancellations.

### Reports
- Revenue by day/week/month, paid/refunded breakdown, service/product sales, booking funnel, popular treatments, customer repeat rate, staff workload/performance, membership stats, CSV exports.
- Clearly distinguish sales revenue, refunds, and discounts. **Do not label profit unless expenses are included.**

### Settings and audit
- Salon identity, logo, contact, WhatsApp, address, working hours, exceptions/holidays, scheduling buffer, cancellation policy, invoice settings, loyalty configuration.
- Audit log for high-impact booking, payment/refund, membership, access and settings changes.

## Database expectations
Design a normalized Prisma schema with well-named relations, indexes, unique constraints and sensible enums. Consider at minimum:
`User`, `CustomerProfile`, `StaffProfile`, `ServiceCategory`, `Service`, `StaffService`, `BusinessHours`, `StaffWorkingHours`, `StaffTimeOff`, `Reservation`, `ReservationService`, `MembershipTier`, `CustomerMembership`, `LoyaltyPointTransaction`, `Sale`, `SaleItem`, `Payment`, `Product`, `InventoryMovement`, `BusinessSettings`, `AuditLog`.

You may revise this list to fit solid domain modeling. Ensure consistency for financial updates, booking concurrency and loyalty redemption. Keep immutable financial history; use transactional writes. Add migrations and realistic development seed data: 1 owner, 2 cashiers/admins, 4 therapists, 20 customers, 10–15 services, 10 products, 3 tiers, bookings and sales. Never commit real customer data or production passwords.

## Architecture and Axios integration
### Structure and dependency direction
Use a small modular monolith. Organize code by business responsibility and keep the request flow easy to trace:

```text
src/
  app/                       # Next.js routing, layouts, Server Components
    api/<resource>/route.ts  # One resource per route; thin HTTP adapters
  components/                # Shared presentation and existing composed screens
    ui/                      # Reusable shadcn/ui primitives
  features/                  # Typed browser API functions grouped by domain
  lib/                       # Small shared rules, schemas, formatting, Axios
  server/
    auth.ts                  # Auth.js configuration and current actor lookup
    db.ts                    # The single Prisma client
    http.ts                  # HTTP input validation and error translation
    services/                # Explicit domain use cases and authorized queries
  types/                     # Browser DTOs and external type augmentation
prisma/                      # Schema, reviewed SQL migrations, development seed
tests/                       # Business-rule tests and database integration tests
```

- Dependency flow: **page/route -> domain service -> Prisma**. Browser components call typed feature API functions through the shared Axios client.
- Keep each route focused on one resource and HTTP method. Do not route the entire application through a catch-all handler or a chain of resource-name checks. The Auth.js catch-all route is the framework exception.
- Routes handle HTTP parsing, current-user lookup, schema validation, and response mapping. Put business authorization, ownership checks, transaction boundaries, and business decisions in domain services so every caller receives the same guarantees.
- Group related use cases in clearly named modules such as `reservations`, `sales`, `customers`, `catalog`, `staff`, and `settings`. Split a module when it has separate responsibilities, not merely because of its line count.
- Reuse the same services from Server Components and Route Handlers. Do not issue HTTP requests to the application's own API from server code.
- Centralize Prisma server-side. Never import its runtime into client components. `import type` for a type is permitted; use browser DTOs for serialized dates and restricted fields.
- Do not add repositories that merely forward Prisma methods, generic CRUD factories, dependency-injection containers, base classes, event buses, or speculative interfaces. Introduce a layer only when a concrete requirement justifies it.

### Readability and maintenance
- Optimize for a developer reading this project for the first time. Use descriptive business names and explicit control flow.
- Format source consistently. Never compress functions, transaction callbacks, JSX screens, or multiple statements onto one line. A short diff is useful only if the code remains readable.
- Give each function one clear responsibility. Extract a helper when it names a real rule, is reused, or makes a long use case easier to follow. Avoid helpers that hide one obvious line behind an abstract name.
- Keep database transactions visible in financial and scheduling use cases. Pass the transaction client into helpers that participate in that transaction; never accidentally use the global client inside them.
- Keep pure rules independent of Next.js and Prisma so money calculations, scheduling boundaries, role policy, and status transitions can be tested without a server.
- Keep authoritative validation schemas shared between browser forms and server handlers. Use strict TypeScript, narrow unknown input, and avoid `any`, blanket casts, and non-null assertions where a checked lookup is clearer.
- Use explicit DTOs or Prisma `select` for responses. Never return password hashes, internal notes, or unrelated customer data just because the database relation contains them.
- Name comments for a non-obvious invariant or tradeoff. Do not narrate what the code already says. Document a known shortcut as `shortcut: <limit>, <when to upgrade>`.
- Keep source and documentation aligned. When changing a shared schema or interface, update its routes, browser callers, fixtures, and tests in the same change.

### HTTP, errors, and security
- Use Axios for browser-to-application requests and external HTTP calls. Keep timeout, credentials, headers, and Indonesian error normalization in the shared instance. Expose named typed domain functions to components.
- Validate incoming input with Zod on the server even when forms validate in the browser. Validate route identifiers, query parameters, timestamps, and monetary limits as well as request bodies.
- Use domain errors for expected failures and translate them once at the HTTP boundary. Return consistent status codes without stack traces, secrets, or internal database errors.
- Enforce permissions at the domain boundary for every nonpublic read and mutation. Navigation visibility and page redirects are additional UX, never the authorization mechanism.
- Use transaction-safe locks/constraints, consistent lock ordering, unique idempotency keys, and immutable ledgers for bookings, payments, inventory, and points.
- Follow Auth.js CSRF handling for authentication and enforce same-origin JSON requests for custom mutations. Never enable permissive credentialed CORS.
- Keep secrets in environment variables with `.env.example`. Avoid unnecessary microservices, queues, and multi-tenant architecture.

### Verification before handoff
- Run formatting, typecheck, lint, business-rule tests, database integration tests, Prisma validation/migrations, and a production build when the environment supports them.
- A dependency cache, schema validation, or passing unit tests is not evidence that the complete app builds or that concurrent transactions work. State exactly which checks ran and which were blocked.
- Do not mark unimplemented screens or infrastructure as complete. Keep the README's implemented scope and remaining work accurate.

## Reliability and security requirements
- Secure authorization on routes, handlers and data access; prevent IDOR.
- Rate-limit or otherwise protect authentication and booking endpoints as appropriate to infrastructure.
- Use atomic transactions and idempotent operations for payments, stock and loyalty; prevent duplicate submissions.
- Verify all scheduling conflict checks at the database side, including concurrency.
- Use safe upload validation for images if implementing uploads (size/type/storage rules).
- Minimize personally identifiable data, never expose customer notes to other customers, and make logs safe.
- Do not pretend automatic WhatsApp messages work. For MVP, provide manual `wa.me` links with prefilled text; an official messaging provider can be integrated later.

## Testing
Provide tests for core business rules and at least one end-to-end booking/POS flow. Cover:
- Auth and role/ownership checks
- Booking within hours, day off, conflict, concurrent conflict
- Accurate POS money calculations, invoice uniqueness
- Membership discounts and point accrual/redemption
- Refund reversal and stock movements
- API validation and Axios error handling

Run typecheck, lint, tests, Prisma validation/migration checks (when local DB available), and production build. Report honestly what passed and what couldn't be run.

## Implementation workflow
1. Inspect the current repository and summarize its state before editing.
2. Initialize Next.js only if no app exists. Match the existing style/conventions where viable.
3. Set up dependencies, Prisma/PostgreSQL and `.env.example`.
4. Design database schema, migrations and seed fixtures.
5. Implement Auth.js, RBAC and server-side domain services.
6. Implement core operational modules in this order: reservations -> customers -> POS -> memberships -> staff/services -> inventory -> reporting/settings.
7. Build customer-facing website and account pages, backed by persisted domain logic.
8. Wire client-side APIs using the shared **Axios** client; avoid static stand-ins for specified functionality.
9. Add tests, polish responsive UX, verify, document setup and architectural choices in `README.md`.

When executing, do not merely generate a plan; **write working source code** and iterate through modules. If time/context is constrained, prioritize a demonstrably working vertical slice (authentication, service browsing, safe booking, payment/POS, customer records) and plainly enumerate unfinished work rather than claiming everything is production-ready.

## Acceptance criteria
- Customers can sign in, browse services, reserve a valid slot, and view/cancel their bookings.
- Concurrent bookings cannot silently double-book a staff member.
- Staff/admin can manage bookings and customer records.
- Cashier can make paid walk-in and reservation-linked sales and print an invoice.
- Membership points/benefits correctly update and reverse with transactions.
- Inventory adjusts with product sales and applicable reversals.
- Owner sees real dashboard KPIs and useful reports.
- RBAC and per-customer data ownership are enforced server-side.
- Browser HTTP calls are implemented via configured **Axios**, Prisma handles DB queries.
- Responsive UI, migrations, seed data, tests, README, `.env.example` and successful production build (where runnable).
