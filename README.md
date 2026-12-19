# NestWise Properties

**A South African property platform for buyers, renters, sellers, and the teams that manage their listings.**

Browse homes, compare favourites, and arrange viewings. Behind the public site, staff manage listings and enquiries while the website owner manages administrator access.

[Explore the interface](#in-the-browser) · [Run locally](#run-with-docker) · [Deploy NestWise](#hosted-deployment)

[![NestWise homepage with a modern home and a buy or rent search form](docs/screenshots/homepage.jpg)](docs/screenshots/homepage.jpg)

## In the browser

| Property search | Listing details |
| --- | --- |
| [![Property search with filters and listing cards](docs/screenshots/property-search.jpg)](docs/screenshots/property-search.jpg) | [![Listing page with a property gallery, price, and viewing request button](docs/screenshots/listing-details.jpg)](docs/screenshots/listing-details.jpg) |
| Filter homes by location, price, and size. Share the search or compare a shortlist. | Browse the gallery, review property details, and request a viewing. |

Screenshots show the running app with the sample property catalog.

## How NestWise works

| Role | Workflow |
| --- | --- |
| **Client** | Find properties to buy or rent, save and compare favourites, request viewings, and submit a property for review. |
| **Admin** | Review submissions, publish listings, manage enquiries, and coordinate viewings. |
| **Website owner** | Invite and manage administrators and update the public business and privacy details. |

The frontend uses **React, Vite, and Sass**. An **Express** API serves the site and stores listings, accounts, and bookings in **PostgreSQL**. **Docker Compose** runs the local stack, **Mailpit** captures development email, and **Postmark** sends production email.

## Run with Docker

Start Docker Desktop and use Docker Compose from the project directory. On a fresh checkout, copy `.env.example` to `.env` and set `PGPASSWORD` and a private `AUTH_SECRET`. Register the first owner using the setup steps below.

```bash
docker compose up -d --build --wait
```

Open [http://localhost:5173](http://localhost:5173). The app container serves React and the API on the same address and connects to PostgreSQL at `postgres:5432` over the Compose network. Set `APP_PORT` in `.env` to choose a different site port.

Check the backend at [http://localhost:5173/api/health](http://localhost:5173/api/health). Follow the app logs with `docker compose logs -f app`.

Run `docker compose stop` to stop both services. PostgreSQL stores records and uploaded photos in the `postgres_data` volume. Compose initializes the schema and sample catalog when the volume is first created.

### Connect pgAdmin 4 desktop

In pgAdmin 4, right-click **Servers** and choose **Register → Server**. Name it **NestWise Docker** and enter these values on the **Connection** tab.

| Field | Value |
| --- | --- |
| Host name/address | `127.0.0.1` |
| Port | `15432` |
| Maintenance database | `nestwise_properties` |
| Username | `nestwise` |
| Password | The `PGPASSWORD` value in `.env` |

After saving, expand **Databases → nestwise_properties → Schemas → public → Tables**. Change `POSTGRES_HOST_PORT` in `.env` if you need a different host port. Docker publishes the database port on your computer’s loopback interface.

### Run the development stack locally

Start Docker Desktop and configure `.env` as described above. Install the Node.js dependencies with `npm ci` on a fresh checkout. If the Docker app is serving the site, free port 5173 with `docker compose stop app` before starting Vite.

```powershell
npm run dev
```

`npm run dev` starts PostgreSQL in Docker and waits for it to become healthy before starting Express. Vite opens its port after the API passes its health check. Open [the frontend](http://localhost:5173) or check [the backend](http://localhost:5000/api/health).

PostgreSQL stays running when you stop the dev servers. Run `docker compose stop postgres` to stop it. For separate terminals, start PostgreSQL with `npm run db:up`, then run `npm run dev:api` for Express and `npm exec vite` for Vite.

### Test emails locally with Mailpit

With PostgreSQL running and [Mailpit](https://mailpit.axllent.org/docs/install/) on your PATH, start the servers with the command below.

```powershell
npm run dev:mailpit
```

Running the command again while the services are up prints the existing site and inbox links.

Sign in at [Owner sign in](http://127.0.0.1:5173/owner/signin), open **Settings → Admin accounts**, and select **Send test invitation**. Open the message in the [Mailpit inbox](http://127.0.0.1:8025), then use the local signup link and setup code to register the admin. This command also captures client verification, booking updates, and password reset emails.

### Import demo records into a fresh database

For a new PostgreSQL volume, start the database and build the app image before the app's first start.

```bash
docker compose up -d --wait postgres
docker compose build app
docker compose run --rm --user root --volume "./server/data/db.json:/tmp/nestwise-demo.json:ro" --env DB_FILE=/tmp/nestwise-demo.json app node server/import-demo.js
docker compose up -d --wait
```

Sign in to migrated accounts with their existing passwords.

## Site features

- Browse all listings at `/properties`, homes for sale at `/buy`, or rentals at `/rent`. The house and apartment subroutes remain available.
- Search by location, property type, market, price range, bedrooms, and bathrooms. Filter and sort choices are stored in the URL so you can reopen or share a search.
- Save listings at `/favorites` and compare up to three at `/compare`. Both selections are stored in the current browser.
- Open a listing at `/properties/:id` for its photos, description, amenities, and availability. You can share it, see related homes, send an inquiry, or request a viewing, purchase, or rental.
- Clients can create an account at `/signup`, sign in at `/signin`, and review viewing requests in `/account`.
- Property sellers use a client account at `/submissions` to submit a property for sale or rent, track the review, and open published listings.
- Invited staff register at `/admin/signup` and return through `/admin/signin`. The `/admin` dashboard supports property submission reviews, enquiry status updates, and viewing requests.
- The website owner creates an account at `/owner/signup` and signs in at `/owner/signin`. The `/owner` dashboard gives an overview of admin accounts. The owner manages invitations and the site's public business details at `/owner/settings`.
- Confirm a viewing or propose a different time from the admin dashboard. Clients can accept or suggest another time in **My Requests**. Viewing times use South African Standard Time (SAST).
- Use `/admin/listings` to create a listing or convert an owner submission into a draft. Upload up to eight JPEG, PNG, or WebP photos (2 MB each), choose a cover photo, and publish, archive, or mark the listing sold or let. Sold and let listings stay accessible by direct link. Drafts and archived listings are visible to admins.

## Website owner registration

During local development, open `/owner/signup`, enter the owner's name, email, and password, then sign in at `/owner/signin`.

For a fresh production database, connect to that database from a trusted workstation using `DATABASE_URL` and provide a private `AUTH_SECRET`. Build and run the private setup server.

```powershell
npm run build
npm run owner:setup
```

Open [local owner setup](http://127.0.0.1:5050/owner/signup) and register the single website owner using the same three fields. Stop the setup server after registration. The owner can then sign in at `/owner/signin` on the production website. The setup command listens only on the workstation's loopback address, and the public production server keeps owner registration closed.

### Admin invitations

In **Owner Settings → Admin accounts → Invite an admin**, enter the person's name and email. Select **Send invitation** to generate a setup code and email it with the signup link, or **Create setup code** to copy and share the invitation details yourself. The recipient opens `/admin/signup`, enters their name, invited email address, setup code, and password, then goes straight to the admin dashboard. Each code expires after 48 hours and can be used once. **Send new invitation** replaces a pending code.

For live email delivery, configure `POSTMARK_SERVER_TOKEN` and `BOOKING_EMAIL_FROM` with a verified sender address on the deployed server. Set `SITE_URL` to the public HTTPS address of the website. Render uses its public service URL by default, and `SITE_URL` can override it for a custom domain. If email is unavailable, the owner can still copy the signup link and setup code.

Owner Settings also lets you set an initial password, edit accounts, reset passwords, and disable or restore sign-in. Disabling an account, resetting its password, or changing its email ends its existing sessions. **Site settings** updates the public business name and contact details.

Choose **Remove** next to an admin to delete their account after confirming. This ends their active sessions and invalidates any pending setup code.

## Booking emails

Booking emails use the same email settings as admin invitations. The server emails the client’s account address when their request changes and honours their email-update preference. Agents can retry a failed email in the dashboard. Demo mode records status changes in the account and skips external delivery.

## Account recovery

**Forgot password?** is available from the client, admin and owner sign-in pages. Reset links expire after 30 minutes and can be used once. Sessions expire after 24 hours. Changing a password from Settings keeps the current session signed in and ends the older sessions. Resetting by email requires signing in again.

New client accounts require an email verification link before signing in. The link lasts 24 hours. The confirmation page asks for the signup password before it starts the session. A client who forgot that password can complete recovery using an email reset link. Existing client accounts can continue signing in. Account and enquiry endpoints have request limits. Set `TRUST_PROXY_HOPS` to match the number of trusted forwarding proxies if a host differs from the default (one on Render, zero elsewhere). The limits are local to each server instance.

## Hosted deployment

Deploy the Docker web service in `render.yaml` on Render or use the Dockerfile on another HTTPS host that runs Express. Set `DATABASE_URL` to the hosted PostgreSQL connection string and configure a private `AUTH_SECRET`. The database role needs permission to create tables and indexes. Prepare the first owner with the private setup command before opening the site.

Before inviting staff or accepting customer requests, add the real business details in **Owner Settings**, publish the real inventory in **Manage listings**, and configure and test Postmark against a real inbox. The sample catalog is for local development and test databases. Enter the approved privacy contact and retention periods in **Owner Settings** to publish them in the privacy notice. Publishing a retention policy does not enable automatic record deletion.

For the production restore check, select a backup from the database host and restore it into a separate restricted database. Confirm the restored accounts, property photos, bookings, and settings against the backup date. Run the app against the restored database with outbound mail disabled or captured by Mailpit. Record the backup and restore times, then dispose of the test database according to the agreed retention policy.

The server generates `/sitemap.xml` from published listings and serves listing-specific titles and social previews. The public HTTPS URL comes from `SITE_URL` or the Render service URL.

## Automated checks

Run `npm test` for the session and search metadata checks. To include signup, invitations, recovery and booking checks, run `npm run build` first and set `TEST_DATABASE_URL` to a PostgreSQL database where the test user can create temporary schemas. GitHub Actions runs the full suite with a dedicated PostgreSQL service.

## Listings API

- `GET /api/properties` accepts `location`, `type`, `status`, `minPrice`, `maxPrice`, `minBeds`, `minBaths`, and `sort`.
- Supported sort values are `featured`, `price-asc`, `price-desc`, and `beds-desc`.
- `GET /api/properties/:id` returns a single listing.
- `GET /api/health` checks whether the API is running.
