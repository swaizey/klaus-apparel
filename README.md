# React + Vite

## Deploy to Cloudflare Pages

The GitHub Actions workflow at `.github/workflows/deploy-cloudflare-pages.yml`
builds the client and deploys `dist/` to Cloudflare Pages when changes are
pushed to `main`. It can also be started manually from the repository's
**Actions** tab.

Create the Cloudflare Pages project first, then add these repository settings
in **Settings → Secrets and variables → Actions**:

| Name | Type | Value |
| --- | --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | Variable | Cloudflare account ID |
| `CLOUDFLARE_PAGES_PROJECT_NAME` | Variable | Existing Pages project name |
| `CLOUDFLARE_API_TOKEN` | Secret | API token with Cloudflare Pages edit permission |

The app makes `/api` requests to its own origin. To keep those features working,
configure the production domain so `/api/*` is routed to the Klaus Worker while
the other paths are served by Pages. A Pages default `*.pages.dev` hostname
does not automatically connect to the Worker API.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is enabled on this template. See [this documentation](https://react.dev/learn/react-compiler) for more information.

Note: This will impact Vite dev & build performances.
You can also try [the experimental native React Compiler support in plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md#rust-react-compiler) by using `compiler: true` in the plugin options instead of using the Babel plugin.

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
