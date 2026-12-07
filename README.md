# NestWise Properties

NestWise is a React and Express real estate site for buying, renting, selling, and arranging viewings. It uses Vite and Sass on the frontend and MySQL for its main data store.

## Run locally

Install dependencies with Node.js 20 or later.

```bash
npm install
npm run dev:demo
```

Open [http://localhost:5173](http://localhost:5173). Demo mode starts Vite and a loopback-only API on port 5000. It loads the sample listing and agent data from `server/data/properties.js`. Demo accounts, bookings, owner posts, and inquiries persist in the ignored `server/data/db.json` file. Set `DB_FILE` to use a different local file.

### MySQL mode

1. Start your MySQL server.
2. For a fresh database, import `database/nestwise_mysql.sql`. The script recreates the NestWise tables, so use it for initial setup only.
3. Copy `.env.example` to `.env` and set `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DATABASE`. Configure `AUTH_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.
4. Run `npm run dev` and open [http://localhost:5173](http://localhost:5173).

To run each service in its own terminal, use `npm run dev:backend` and `npm run dev:frontend`. Vite proxies `/api` to port 5000 by default. Set `VITE_API_BASE_URL` if the frontend needs to reach a separately hosted API.

## Site features

- Browse all listings at `/properties`, homes for sale at `/buy`, or rentals at `/rent`. The house and apartment subroutes remain available.
- Search by location, property type, market, price range, bedrooms, and bathrooms. Filter and sort choices are stored in the URL so you can reopen or share a search.
- Save listings at `/favorites` and compare up to three at `/compare`. Both selections are stored in the current browser.
- Open a listing at `/properties/:id` to share it, see related homes, send an inquiry, or request a viewing, purchase, or rental.
- Create an account to manage requests and owner submissions. Submit a property for sale at `/post/sell` or to rent out at `/post/rent`.
- Sign in at `/admin` with the configured admin account to review clients, inquiries, owner submissions, and viewing, buy, and rent requests.

## Build and serve

```bash
npm run build
npm start
```

Express serves the built React app, listing images, and API from the same origin. For a local test of the production build with demo data, run `node server/index.js --demo` after building and open [http://localhost:5000](http://localhost:5000).

The `render.yaml` file describes a full-stack Render service. Configure the MySQL connection and authentication environment variables on the host. Leave `VITE_API_BASE_URL` unset for a same-origin deployment.

## Listings API

- `GET /api/properties` accepts `location`, `type`, `status`, `minPrice`, `maxPrice`, `minBeds`, `minBaths`, and `sort`.
- Supported sort values are `featured`, `price-asc`, `price-desc`, and `beds-desc`.
- `GET /api/properties/:id` returns a single listing.
- `GET /api/health` checks whether the API is running.
