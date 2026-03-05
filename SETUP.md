# Setup

## What we need from you

### Geoapify API key

- **Where**: [Geoapify MyProjects](https://myprojects.geoapify.com/) → create or open a project → **API Keys**.
- **One key** covers Geocoding (incl. Address Autocomplete) and Routing on the free tier.
- **Free tier**: ~3,000 geocoding requests/day; Routing has a free plan (see [Geoapify pricing](https://www.geoapify.com/pricing/)).

**Set the key locally:**

1. Copy `.env.example` to `.env`.
2. Set `VITE_GEOAPIFY_API_KEY` to your key (no quotes).

**Railway:** Add the same variable in the project → **Variables**: `VITE_GEOAPIFY_API_KEY` = your key. Vite bakes it into the client build at deploy time.

### Docs (for implementation)

- **Routing** (distance for quote): [Routing API](https://apidocs.geoapify.com/docs/routing/) — `GET https://api.geoapify.com/v1/routing?waypoints=lat,lon|lat,lon&mode=drive&format=json&apiKey=KEY`. Response has `distance` (use `units=metric` for km).
- **Address autocomplete**: [Address Autocomplete API](https://apidocs.geoapify.com/docs/geocoding/address-autocomplete/) — `GET https://api.geoapify.com/v1/geocode/autocomplete?text=...&format=json&apiKey=KEY`. Use result `lat`/`lon` for routing.
- **Forward geocoding** (address → lat/lon if we don't use autocomplete): [Forward Geocoding](https://apidocs.geoapify.com/docs/geocoding/forward-geocoding/).

No other keys or docs required for the current scope. When we add fuel or labor, we'll still only use Geoapify for addresses and route distance.

## Deploy (Railway)

- Build: `npm run build` (output in `dist/`).
- Root: set to `dist` for a static site, or point Railway at the repo and use `npm run build` + serve `dist` (e.g. static site service).
- Env: set `VITE_GEOAPIFY_API_KEY` in Railway variables so the built app has the key.

## Repo

- **GitHub**: [https://github.com/LampByLit/mover](https://github.com/LampByLit/mover)
- `.env` is gitignored. Commit when ready; never commit the key.
- First push from this folder: `git init`, `git add .`, `git commit -m "Initial commit"`, `git remote add origin https://github.com/LampByLit/mover.git`, `git branch -M main`, `git push -u origin main`.
