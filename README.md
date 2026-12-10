<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

## CGM integration foundation

See [docs/CGM_INTEGRATION_SPEC.md](docs/CGM_INTEGRATION_SPEC.md) for the provider-independent CGM data contracts, simulated ESP32 boundary, dual-sync architecture, implementation tasks, and release blockers. Commercial CGM providers are not connected until model support and manufacturer-authorized access are confirmed.

View your app in AI Studio: https://ai.studio/apps/14afcfac-0baf-43ba-8289-4c4ad8c320b3

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
