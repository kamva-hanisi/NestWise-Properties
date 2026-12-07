# NestWise Properties

NestWise is a React and Express real estate site for buying, renting, selling, and arranging viewings. It uses Vite and Sass on the frontend and PostgreSQL for its data store.

## Run with Docker

Start Docker Desktop and use Docker Compose from the project directory. On a fresh checkout, copy `.env.example` to `.env` and set `PGPASSWORD`, `AUTH_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.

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

### Run the frontend and backend in separate terminals

You can run Vite and Express on your computer while PostgreSQL runs in Docker. Install the Node.js dependencies and free the site port if the Docker app is running.

```powershell
npm ci
docker compose stop app
docker compose up -d --wait postgres
```

Run `npm run dev:web` in the frontend terminal and `npm run dev:api` in the backend terminal, both from the project folder. Open [the frontend](http://localhost:5173) or check [the backend](http://localhost:5000/api/health). Vite forwards `/api` to Express, and Express connects to the local Docker database on `POSTGRES_HOST_PORT`.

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
- Staff use a private invitation link to register and sign in at `/admin/signin`. The `/admin` dashboard supports property submission reviews, enquiry status updates, and viewing requests.
- The first website owner uses a private setup link and signs in at `/owner/signin`. The `/owner` dashboard manages admin accounts and the site's public business name and contact details.
- Confirm a viewing or propose a different time from the admin dashboard. Clients can accept or suggest another time in **My Requests**. Viewing times use South African Standard Time (SAST).
- Use `/admin/listings` to create a listing or convert an owner submission into a draft. Upload up to eight JPEG, PNG, or WebP photos (2 MB each), choose a cover photo, and publish, archive, or mark the listing sold or let. Sold and let listings stay accessible by direct link. Drafts and archived listings are visible to admins.

## Website owner setup

To hand off a fresh deployment, run this command against the PostgreSQL database used by that deployment. Use the buyer's email, the deployed website URL, and the private `AUTH_SECRET` configured for the backend.

```sh
npm run owner:link -- buyer@example.com https://properties.example.com
```

For the Docker app service, use `docker compose exec app npm run owner:link -- buyer@example.com https://properties.example.com`. The command can also read the website URL from `SITE_URL`.

Share the printed link privately with the buyer. Their email is filled in on the setup page. They enter their name, choose a password, and go to the owner dashboard. The link expires after 48 hours and is consumed when the account is created. Run the command again to replace an unclaimed link. Once an owner account exists, use `/owner/signin`.

For a local test, start PostgreSQL, `npm run dev:api`, and `npm run dev:web`, then pass `http://localhost:5173` as the website URL. The command checks that the running website accepts the generated link before printing it.

In **Admin accounts → Invite an admin**, enter a staff member's name and email, select **Create invitation**, then **Copy invitation link**. Share the link privately. The recipient opens it and chooses a password for their prefilled email address. Each link expires after 48 hours and can be used once. **New link** replaces a pending invitation. You can also set an initial password, edit accounts, reset passwords, and disable or restore sign-in. Disabling an account, resetting its password, or changing its email ends its existing sessions. **Site settings** updates the public business name and contact details.

## Booking emails

Set `POSTMARK_SERVER_TOKEN`, `BOOKING_EMAIL_FROM` to a verified sender, and `SITE_URL` to the deployed site URL. The server emails the client’s account address when their request changes and honours their email-update preference. Agents can retry a failed email in the dashboard. Demo mode records status changes in the account and skips external delivery.

## Hosted deployment

The `render.yaml` file describes a Docker web service. Set `DATABASE_URL` to the hosted PostgreSQL connection string and configure `AUTH_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. The app initializes the schema at startup, so the database user needs permission to create tables and indexes. Run `database/sample-catalog.sql` against the initialized database to load the optional sample catalog.

## Listings API

- `GET /api/properties` accepts `location`, `type`, `status`, `minPrice`, `maxPrice`, `minBeds`, `minBaths`, and `sort`.
- Supported sort values are `featured`, `price-asc`, `price-desc`, and `beds-desc`.
- `GET /api/properties/:id` returns a single listing.
- `GET /api/health` checks whether the API is running.
