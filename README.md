# AURA Student Application

The student frontend is the learner-facing web client for AURA's French-learning and TCF/TEF preparation workflows. It is a standalone Next.js application in the App Router style, written primarily in TypeScript and React, and integrated with the shared `@aura/core`, `@aura/ui`, and `@aura/types` workspace packages.

This repository documents the frontend client only. Course, test, subscription, messaging and simulation records are primarily managed by the backend API; external services and backend configuration are required for integrated behavior.

## Capabilities represented in routes and components

- Public landing, information, policy and documentation pages.
- Account registration, login, password recovery, welcome and free-trial activation screens.
- Student home, profile, settings, course discovery and course detail flows.
- Test discovery, test taking, result review, history, corrections and level assessment.
- TCF/TEF simulation and exam-runner routes.
- Voice and immigration simulation routes, booking, history/results/usage and supporting pages.
- Live session listings and participation routes, chat/messaging, notifications, posts and marketplace pages.
- AI chat/assistant UI, progress and achievement components, file/media viewers, and learner analytics components.

A route or component establishes that a UI path exists in source; it does not by itself prove a backend integration works in every environment.

## Architecture

```mermaid
flowchart TB
  Browser[Browser] --> App[Next.js App Router]
  App --> Pages[Public, auth and student route groups]
  Pages --> UI[Feature and shared UI components]
  UI --> State[React contexts and hooks]
  State --> Services[Client services and API client]
  Services --> API[Express backend API]
  Services --> Firebase[Firebase client integration]
  Services --> Realtime[Socket.IO / Pusher / Agora clients]
  API --> Data[(Backend persistence and providers)]
```

The root layout composes theme, language, authentication, error-boundary, notification/toast, and global-call UI. Routes are grouped into `(public)`, `(auth)`, and `(student)` segments, keeping page routing distinct from cross-cutting providers. Shared package imports reduce duplication with the manager and admin clients.

## Technology

| Concern | Implementation evidence |
|---|---|
| Framework | Next.js 16 App Router |
| UI runtime | React 19 and TypeScript |
| Styling/components | Tailwind CSS, Radix UI-based component set and shared `@aura/ui` |
| Validation/forms | Zod, React Hook Form and resolver packages |
| API/data fetching | Shared API client and Axios/SWR dependencies |
| Authentication | App auth contexts/hooks, Firebase client dependency, token and role helper modules |
| Realtime/media | Socket.IO client, Pusher client, Agora RTC and VAPI web dependency are declared |
| UX | Theme and language providers, Sonner notifications, error and chunk-error handling |

Dependencies may be used conditionally; a declared package is not evidence that every screen invokes it.

## Source map

```text
src/
├── app/
│   ├── (public)/                 # Public marketing/information routes
│   ├── (auth)/                   # Login, registration and account flows
│   ├── (student)/                # Learner-only pages and workflows
│   └── api/                      # Next route handlers used by select client-side flows
├── components/                   # Feature UI and reusable presentation components
├── contexts/                     # Authentication and study-session contexts
├── hooks/                        # API, auth, analytics, messaging, RTC and upload hooks
├── lib/
│   ├── api-client.ts             # Shared request boundary
│   ├── services/                 # Feature client services
│   ├── secureStorage.ts          # Client storage helper
│   └── tokenValidator.ts         # Token-related helper
└── styles/                       # Additional feature components/styles in the current layout
```

The codebase contains both `components` and `styles` trees with feature component files. Consult imports from active route/layout modules when determining which duplicate or legacy artifacts are in use.

## Data flow

A typical page renders route-specific components, reads identity and study state through contexts/hooks, and calls a client service or API helper. The backend authenticates and authorizes requests, applies domain logic, and persists state in PostgreSQL. Realtime clients are used for messaging, call notifications, and live-session experiences where wired by the relevant feature.

```mermaid
sequenceDiagram
  actor Student
  participant UI as Student route/component
  participant Client as Hook/service/API client
  participant Backend as Backend API
  participant Store as PostgreSQL / provider
  Student->>UI: Choose course, test or session action
  UI->>Client: Validate input and invoke feature operation
  Client->>Backend: HTTP request with applicable auth context
  Backend->>Store: Apply feature logic and persist/read records
  Store-->>Backend: Data/result
  Backend-->>Client: API response
  Client-->>UI: Update view state and feedback
```

Some AI, voice and immigration flows may use dedicated Next route handlers or external provider integrations. Inspect each route and corresponding backend route before assuming whether processing is browser-side, proxied, or backend-owned.

## Authentication and access

The app includes `AuthContext`, Firebase auth integration, auth services, protected-route/role guards, session/token helpers, and subscription/level access components. The backend also has JWT and role/plan middleware. The frontend guards improve navigation and user experience; authorization for sensitive operations must be enforced server-side. Do not treat client-side route protection as the security boundary.

## Local development

### Requirements

- Node.js/npm compatible with the root workspace configuration.
- The parent `aura-platform` repository with submodules initialized if using shared `@aura/*` packages.
- Backend URL and any needed Firebase/provider configuration for integrated workflows.

### From the superproject

```bash
git clone --recurse-submodules https://github.com/auratcftef-droid/aura-platform.git
cd aura-platform
npm install
npm run student:dev
```

The workspace script starts the student app on port `3000`. To run this repository alone, install its dependencies in a workspace-compatible setup and use:

```bash
npm run dev
npm run lint
npm run build
```

The app declares Next development, build, start and lint scripts. Configure local environment values without committing secrets; the exact public environment variable names should be verified in the active app/client configuration.

## Testing and limitations

The repository includes route-specific and cross-cutting UI code, test/debug HTML artifacts, and lint/build scripts. This README does not claim a particular test coverage level or passing CI status. Reproduce key user flows with a development backend and appropriate sandbox services before release.

## Related repositories

- [Platform integration/superproject](https://github.com/auratcftef-droid/aura-platform)
- [Backend API](https://github.com/auratcftef-droid/auratcftef_backend)
- [Manager application](https://github.com/auratcftef-droid/auratcf_manager_frontend)
- [Admin application](https://github.com/auratcftef-droid/auratcf_admin_frontend)
