# MedLink — Smart Emergency Medical Data Sharing System

Start with [project goals](GOALS.md), [roadmap](PLANS.md) and the [documentation vault](docs/00-Home.md). Open the docs directory in Obsidian or follow ordinary Markdown links.

## Run it

MedLink is a React + Vite web app on Firebase (Auth, Firestore, Storage) with a separate Flask
research model. Everything runs locally against the Firebase emulators with synthetic data:
[setup guide](docs/SETUP.md) (clean machine to demo and full test run) and
[presentation demo](docs/DEMO.md).

## Invariants

All data is synthetic. Only fields the patient explicitly shares can reach the public emergency page,
and the owner can revoke the link at any time. The assessment is a research demonstration on the
UCI Heart Disease data, not a diagnosis.

## Side effects

The local demo and tests use emulators only. Public HTTPS deployment is prepared but not performed;
see `docs/DEPLOYMENT.md` (owner approval required for billing, rules and deploys).

## React frontend

The active implementation is in [frontend](frontend/README.md). It includes the initial Figma authentication screens and local setup instructions.
