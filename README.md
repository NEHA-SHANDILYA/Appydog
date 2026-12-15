# AppyDog – Dog-Walking Agency Backend (Node.js / Express / MySQL)

AppyDog is the REST backend for a UK dog-walking agency. It powers two clients from one Express server:
a **mobile app** for dog owners and dog walkers, and a **web admin panel** for the agency. Owners register
their dogs and book walks (one-off, recurring weekly, or overnight). Walkers get invited to bookings,
accept or hand them back, mark them complete, and track their earnings. The agency manages the whole
operation: services and pricing, walker commission bands, owner discounts, reassignments, holidays,
dashboards and reports. Payments run as **GoCardless direct debits** (GBP). Push notifications go out
through **Firebase Cloud Messaging**, and transactional email goes through **Nodemailer**.

---

## Features

**Dog owners (mobile)**
- Register and log in with a bearer token, edit profile, upload profile picture (stored on S3)
- Add, edit and remove dogs
- Look up addresses by postcode (OpenCage geocoding)
- Browse available walkers and create bookings: one-off, weekly-recurring ("Normals") and overnight
- Calendar views of upcoming and previous bookings; edit or cancel bookings; manage recurring orders
- GoCardless mandate setup through a redirect flow (`/redirectcustomer` completes the flow)
- In-app notification feed
- Password reset by email (server-rendered EJS pages)

**Dog walkers (mobile)**
- Booking invitations: accept, or hand back to the admin or to another walker (single or multi-booking)
- Today's bookings, list and calendar views, "work completed"
- Client list with private notes on each client
- Holiday calendar: submit and remove holidays, see which walkers are off on a given day
- Earnings and transaction history, calculated from per-walker commission bands

**Agency admin (web panel)**
- CRUD for owners, dogs, walkers, walker categories and commission bands, and services
- Booking views by state (pending, recurring, incomplete, completed, processed) with bulk accept, cancel and delete
- Walker assignment and reassignment, with availability checks (holidays and clashing bookings)
- Admin-created bookings (same schedule, different schedule per day, overnight)
- Owner discounts with a discount re-calculation helper
- Dashboard KPIs: pending/completed/incomplete counts, monthly and weekly service volume, walker utilisation, inactive users
- Owner and walker reports, CSV export of walker bookings, walker revenue by date range
- Broadcast push notifications plus an admin notification inbox
- GoCardless payment collection and payment-status lookup
- Dog-boarding records with emailed PDF

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime / framework | Node.js, Express 4 |
| Database | MySQL (`mysql` driver, parameterised queries via a promise wrapper); `mysql2` pool for the legacy user module |
| Auth | JWT-based API tokens (`jsonwebtoken`), password hashing with `bcrypt`/`bcryptjs` |
| Payments | GoCardless (`gocardless-nodejs` SDK + REST API) – redirect flows, mandates, payments |
| Push notifications | Firebase Cloud Messaging (HTTP via `axios`); `firebase-admin` scaffolded in `firebase.js` |
| File storage | AWS S3 (`aws-sdk` v2 and `@aws-sdk/client-s3` v3, `multer`, `multer-s3`) |
| Email | Nodemailer (Gmail transport) |
| Geo | OpenCage geocoding API, `proj4` coordinate conversion |
| Logging | Winston with a custom S3 transport (daily JSON log file of every API hit) |
| Views | EJS (password-reset pages) |
| Reporting | `fast-csv`, `moment` / `moment-timezone` |
| Dev tooling | `nodemon`, `dotenv` |

---

## Architecture

### Folder map

```
.
├── server.js                  # Express bootstrap: middleware, router mounting, 404, error handler
├── config/
│   ├── connection.js          # MySQL connection used by the domain modules
│   └── fileConfig.json        # Upload rules (allowed extensions, S3 dir, filename prefix)
├── db/db-connection.js        # mysql2 pool + promise query (used by the user/template modules)
├── routes/                    # One Express Router per domain (booking, walker, owner, payment, mobile…)
├── models/                    # Request handlers + SQL for each domain (business logic lives here)
├── controllers/               # Class-based controllers (user/email/template); older modules
├── middleware/
│   ├── logger.js              # logApiHits → Winston → custom S3 transport
│   ├── auth.middleware.js     # JWT + role-based guard
│   ├── error.middleware.js    # Central error → JSON response
│   ├── awaitHandlerFactory…   # async handler wrapper
│   └── validators/            # express-validator schemas
├── utils/
│   ├── helper/
│   │   ├── queryExec.js            # queryPromise(sql, values) – promise wrapper over mysql
│   │   ├── tokenChecker.js         # Bearer-token lookup for mobile endpoints
│   │   ├── notification.js         # FCM sender + notification log (notificationapi table)
│   │   ├── notificationStructure.js# Builds owner/walker messages for booking events
│   │   ├── createBookingHelper.js  # Expands recurring/overnight bookings into dated occurrences
│   │   ├── walkerAvail.js          # Walker clash detection
│   │   ├── discountModifider.js / bookingValueUpd.js  # Price/discount recalculation
│   │   └── fileOperation.js        # S3 upload/download/presigned-URL helpers
│   ├── HttpException.utils.js
│   └── userRoles.utils.js
├── custom-s3-transport.js     # Winston transport that appends JSON lines to a daily S3 object
├── firebase.js                # firebase-admin initialisation (service-account credential)
└── views/app-web/             # EJS pages: reset password, invalid token, result message
```

### Request flow

```mermaid
flowchart LR
    A[Mobile app<br/>owners & walkers] -->|Bearer api_token| S
    W[Admin web panel] --> S
    subgraph S[Express server - server.js]
      M1[express.json / urlencoded / cors] --> M2[logApiHits<br/>Winston → S3]
      M2 --> R[Routers<br/>/dogwalker/public/api, /api/v1/booking,<br/>/users, /walker, /payment …]
      R --> H[Model handlers<br/>business logic + SQL]
      H --> E[errorMiddleware / 404]
    end
    H --> DB[(MySQL)]
    H --> GC[GoCardless API]
    H --> FCM[Firebase Cloud Messaging]
    H --> S3[(AWS S3)]
    H --> MAIL[Gmail SMTP]
    H --> GEO[OpenCage geocoding]
```

Booking creation (mobile `POST /dogwalker/public/api/create-booking`):

```mermaid
sequenceDiagram
    participant App as Owner app
    participant API as Express
    participant DB as MySQL
    participant GC as GoCardless
    participant FCM as FCM
    App->>API: create-booking (type, days, walkers, services)
    API->>DB: verify token → owner id
    API->>DB: check existing bookings per day
    API->>DB: INSERT booking_master
    alt owner has no mandate
        API->>GC: redirectFlows.create (prefilled customer)
        API->>DB: upsert userAccount.flowid
        API-->>App: GoCardless redirect link
    else mandate exists
        API->>API: createBookingHelper → dated occurrences
        API->>DB: INSERT owner_walker_mapping, booking_details, booking_payments
        API->>FCM: notify owner (submitted) + walker (invitation)
        API-->>App: paymentid + mandate
    end
```

---

## Key API Endpoints

The app exposes about 230 routes. The most important ones, grouped by domain:

### Mobile – auth & profile (`/dogwalker/public/api`)
| Method | Path | Purpose |
|---|---|---|
| POST | `/register` | Owner/walker sign-up |
| POST | `/login` | Login, returns API token + user profile |
| GET | `/logout` | Invalidate API token |
| GET | `/userprofile` | Current user profile |
| POST | `/edit-profile` | Update profile |
| POST | `/s3-upload` | Upload image to S3, returns URL |
| POST | `/get_user_address` | Postcode → address/coordinates |

### Mobile – owner bookings & dogs
| Method | Path | Purpose |
|---|---|---|
| POST | `/dog-register`, `/dog-edit`, `/dog-remove` · GET `/dog-list` | Manage dogs |
| POST | `/walker-list`, `/v2/walker-list` | Available walkers |
| POST | `/create-booking` | Create one-off / recurring / overnight booking |
| GET | `/upcoming-booking`, `/previous-booking`, `/upcoming-booking-overnight`, `/upcoming-booking-normal` | Booking calendars |
| POST | `/edit_booking`, `/cancel_booking` | Modify / cancel |
| POST | `/re_occuring_order`, `/edit_re_occuring_order`, `/delete_re_occuring_order` | Recurring orders |
| POST/PUT/GET | `/insertPayCredentials`, `/paymentCredentials`, `/getPaymentCredentials` | GoCardless mandate details |
| GET | `/redirectcustomer` | GoCardless redirect-flow completion |

### Mobile – walker workflow
| Method | Path | Purpose |
|---|---|---|
| POST | `/accept_booking` | Accept an invitation |
| POST | `/resign_admin`, `/resign_otherwalker` (+ `_walker`, `_multi_bookings` variants) | Hand a booking back to the admin or to another walker |
| POST | `/today_booking`, `/my_booking`, `/my_bookings_listview`, `/walker_calendar_booking` | Schedules |
| POST | `/work_completed` | Mark a walk complete |
| POST | `/my_client`, `/view_client_order`, `/my_clients_edit_note` | Client book |
| POST | `/holidays_calendar`, `/holidays_submit_holiday`, `/holidays_remove_holiday` | Holidays |
| POST | `/previous_earning`, `/previous_earning_details`, `/my_transaction_new`, `/my_transaction_details` | Earnings |
| POST | `/notifications`, `/notifications_new`, `/booking_summary` | Feeds |

### Admin panel
| Prefix | Examples | Purpose |
|---|---|---|
| `/api/v1/booking` | `GET /allBookings`, `GET /allPending`, `PUT /allaccept/:bookingIds`, `PUT /allcancel/:bookingIds`, `GET /allReoccur`, `PUT /assignBooking`, `GET /allcompbooking`, `GET /allProcessed` | Booking lifecycle management |
| `/makeBooking`, `/makeBookDiff`, `/Overnight` | `POST /makeBookingSame`, `POST /makeBookingDiff`, `POST /makeBookingOvernight` | Admin-created bookings |
| `/users` | `GET /dogOwner`, `POST /dogOwners`, `POST /insertDog`, `GET /ownCal`, `GET /walkCal` | Owners, dogs, calendars |
| `/walker` | `GET /walkers`, `POST /addwalkers`, `GET /categoryWalkers`, `POST /submitCommission`, `POST /holidays`, `GET /booking/:id/csv`, `POST /walkerRevenue` | Walkers, commission bands, holidays, revenue |
| `/reassign` | `GET /reassignData`, `PUT /approved/:bookingId`, `PUT /rejected/:bookingId`, `POST /check-walker` | Reassignment requests + availability |
| `/discount-Owner` | `GET /allDiscount`, `POST /allDiscounts`, `GET /dashboard`, `GET /serviceMonthly`, `GET /weeklyWalkerUtility` | Discounts + dashboard KPIs |
| `/Services` | `GET /allService`, `POST /allServices`, `POST /adminLogin` | Service catalogue, admin login |
| `/reports` | `POST /reportowner/:id`, `POST /reportwalker/:id` | Owner / walker reports |
| `/notification`, `/global` | `POST /notification`, `GET /AdminNotification`, `POST /global/global-notification` | Push notifications |
| `/payment` | `POST /`, `GET /statusPayment/:transactionId` | GoCardless payment collection / status |
| `/api` | `POST/GET/PUT/DELETE /boarding`, `POST /send_pdf` | Dog boarding |
| `/dogwalker/public/api` | `POST /sendLinkForgot`, `GET /reset/:token`, `GET /set-new-password` | Password reset (EJS) |

---

## Data Model (MySQL)

| Table | Role |
|---|---|
| `users` | Owners and walkers (`userType` = `dog-owner` / `dog-walker`), profile, geo, API token, FCM device token, walker band, owner discount |
| `dogs` | Dogs owned by a user (`dogOwnerId`) |
| `booking_master` | One row per booking request: type (normal / recurring / overnight), value, date range, status |
| `booking_details` | One row per dated occurrence: service, rate, number of dogs, subtotal, accepted/completed/fulfilled flags |
| `owner_walker_mapping` | Which walker(s) serve which owner's booking |
| `booking_payments` | Amount due per occurrence, GoCardless transaction id, payment status |
| `userAccount` | GoCardless flow id, mandate id, customer id per owner |
| `service_master` | Service catalogue and pricing |
| `perference`, `walker_commission` | Walker bands and commission rates |
| `booking_owners_discounts` | Owner discount windows |
| `walkers_holidays` | Walker holidays |
| `users_notes` | Walker's private notes on clients |
| `notificationapi`, `notification_master`, `admin_notification` | User notification log, broadcast templates, admin inbox |
| `user_verifications` | Password-reset tokens with expiry |
| `user_dog_boarding` | Dog boarding records |
| `admins` | Admin panel accounts |
| `deletedUsers` | Archive of deleted user rows |

---

## Notifications & Background Work

- **Push notifications.** These are event-driven, with no scheduler. Booking submission, invitation, acceptance,
  reassignment, cancellation and completion each call `sendGlobalNotification` /
  `notificationStructure.notificationLog`. Those functions send to the owner's and walker's FCM device tokens and
  write each message to `notificationapi`, which backs the in-app notification feed. Admins can broadcast
  to selected device tokens.
- **Email.** Password-reset links, boarding PDFs and report emails go through Nodemailer.
- **Request logging.** `middleware/logger.js` logs every request and response (method, URL, status, duration)
  through Winston into a per-day JSON object in S3 (`logs/api-hits-YYYY-MM-DD.json`).
- **There are no cron jobs or queues.** Everything runs inside the request cycle.

---

## Getting Started

### Prerequisites
- Node.js 18+
- A MySQL database containing the schema above
- An AWS S3 bucket, a GoCardless account, and a Firebase project for FCM

### Environment variables

Create a `.env` file in the project root. The code reads these names:

```dotenv
# Server
PORT=3331

# MySQL (db/db-connection.js)
DB_HOST=<mysql-host>
DB_USER=<mysql-user>
DB_PASS=<mysql-password>
DB_DATABASE=<database-name>

# Auth
ACCESS_TOKEN_SECRET=<random-long-secret>   # mobile API tokens
SECRET_JWT=<random-long-secret>            # auth middleware / user module

# AWS S3 (uploads + API-hit logs)
BUCKET_KEY=<aws-access-key-id>
BUCKET_SECRET_ACCESS_KEY=<aws-secret-access-key>
BUCKET_REGION=<aws-region>
S3_BUCKET=<bucket-name>

# GoCardless
GoCardlessAccessToken=<gocardless-access-token>

# Firebase Cloud Messaging
FCM_TOKEN=<fcm-server-credential>
FCM_ENDPOINT=<fcm-send-endpoint>
```

The MySQL connection used by the domain modules is defined in `config/connection.js`. Point it at your
database before you run the server.

### Firebase credential file
`firebase.js` loads a Firebase Admin service-account key from
`config/dgnotification-53224-firebase-adminsdk-r8ho5-8cdbba28f9.json`.
That file is git-ignored. Download a service-account key from your Firebase project and save it at
that path. Never commit it.

### Install and run

```bash
npm install
mkdir -p uploads          # multer writes temporary uploads here before pushing to S3
npm run serve             # nodemon server.js → http://localhost:3331
# or
node server.js
```

| Script | Command |
|---|---|
| `npm run serve` | `nodemon server.js` |
| `npm test` | placeholder (no test suite yet) |

---

## What I Built / Key Engineering Decisions

- **One backend for three audiences.** The mobile owner app, mobile walker app and admin panel all run on one
  Express server. Routers are split by domain and the mobile surface sits under its own prefix
  (`/dogwalker/public/api`), so it could be versioned separately (`/v2/walker-list`).
- **Recurring-booking expansion.** `createBookingHelper` / `getNextDayDate` turn a weekly or overnight
  request into concrete dated rows in `booking_details`. Each walk can then be accepted, reassigned,
  completed, discounted and paid on its own, while `booking_master` keeps the parent request.
- **Direct-debit payments with GoCardless.** First-time owners go through a GoCardless redirect flow, and the
  mandate is captured in `/redirectcustomer` and stored in `userAccount`. Later bookings reuse the mandate,
  and the admin collects payments per occurrence, recording the transaction ids against `booking_payments`.
- **Walker operations modelling.** Commission bands (`perference` / `walker_commission`) drive walker earnings,
  and holidays plus clash checks (`walkerAvail`, `/reassign/check-walker`) gate assignment. A reassignment
  workflow lets walkers hand bookings back to the admin or pass them directly to another walker.
- **Notification pipeline.** `notificationStructure` builds context-rich messages (owner, walker, dog names,
  service) from booking events. It fans them out to owner and walker devices over FCM and persists every
  message, so the in-app feed and the push history always match.
- **Pricing and discounts.** Owner discount windows are applied through dedicated helpers
  (`discountModifider`, `bookingValueUpd`) that recompute booking values when discounts or services change.
- **Observability.** A custom Winston transport (`custom-s3-transport.js`) writes structured JSON for each API
  hit to a daily S3 object, which gives a cheap audit trail without a log server.
- **Geo features.** Postcode lookup through OpenCage returns address autofill data, latitude/longitude, and
  grid easting/northing computed with `proj4`.
- **Operational reporting.** Dashboard aggregates, weekly and monthly service volume, walker utilisation,
  inactive-user detection, and CSV/email reports for owners and walkers.
