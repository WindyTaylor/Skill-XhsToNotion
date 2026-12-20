# Agent Instructions

For branch selection and releases, follow [AGENTS.md](AGENTS.md). Use `develop` for maintenance and the maintainer's OpenClaw server, and `main` for stable public installations.

Before starting routine work in this project, read `README.md` for the current route and implementation map. Read `doc/AI_INIT.md` when changing setup or onboarding behavior.

Treat `program` as the active Python CLI and skill development area. Keep local credentials, especially `program/config.json`, out of commits.

Prefer targeted reads over whole-file reads for large frontend files. For `program/web/materials.js` and `program/web/styles.css`, search for the relevant function or selector first and read only nearby context unless a broader refactor requires more.
