# Wichtel-Auslosung – Home-Assistant-Add-on

Blinde Wichtel-Auslosung mit Vorjahres-Historie, verschlüsselten Zuordnungen, Audit-Modus und Versand per
E-Mail oder WhatsApp.

[![Repository zu Home Assistant hinzufügen](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FAyakashi97%2Fwichtel-auslosung)

## Installation

1. *Einstellungen → Add-ons → Add-on Store → ⋮ → Repositories* und `https://github.com/Ayakashi97/wichtel-auslosung` hinzufügen.
2. **Wichtel-Auslosung** installieren und starten.
3. Den Setup-Code aus dem Log holen und die Weboberfläche öffnen.

Ausführliche Anleitung: [wichtel-auslosung/DOCS.md](wichtel-auslosung/DOCS.md)

## Entwicklung

```bash
cd wichtel-auslosung/app
npm ci
cp .env.example .env      # Werte anpassen
npm run db:seed           # optional: Demo-Daten (2025 ausgelost, 2026 als Entwurf)
npm run dev               # http://localhost:3000
```

- `npm test`: Unit- und Integrationstests (Algorithmus gegen Brute Force, Krypto, RBAC, Import, Historie)
- `npm run typecheck`, `npm run build`
- Schema geändert? `npm run db:generate`. Migrationen laufen beim Start automatisch.

Stack: Next.js 16 (standalone), React 19, Tailwind 4, SQLite (better-sqlite3) mit Drizzle, Argon2id, AES-256-GCM.

## Releases

`version` in `wichtel-auslosung/config.yaml` erhöhen und auf `main` pushen. GitHub Actions baut die Images
`ghcr.io/ayakashi97/wichtel-auslosung-{amd64,aarch64}`, danach bietet Home Assistant das Update an.
Beim ersten Release das GHCR-Paket auf **public** stellen (GitHub → Packages → Package settings).
