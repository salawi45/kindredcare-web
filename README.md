# KindredCare Web

The KindredCare interface: Vite, React and TypeScript, made for tablets. It talks to
`kindredcare-api` over REST with a session cookie. Project context and rules are in
[CLAUDE.md](CLAUDE.md).

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
npm run demo         # no API: invented data, kept in memory until the page reloads
```

The API must be running at `http://127.0.0.1:8000`; see the API repo. The dev server
forwards `/api` there, so the browser sees one origin and needs no CORS. To use another
address, set `API_PROXY_TARGET` in `.env.development.local`.

To try it on a tablet on the same network, run `npm run dev -- --host` and open the
address it prints. Synthetic data only.

## Check it

```bash
npm run build        # typecheck and build
npm run lint
npm test
```

## Contract types

`src/api/schema.ts` is generated from the `main` branch of the sibling `kindredcare-api`
repo. Do not edit it. After a contract change:

```bash
npm run api:types
```
