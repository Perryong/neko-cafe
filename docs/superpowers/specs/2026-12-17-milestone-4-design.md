# Milestone 4 · Online — design

**Intent.** Put Neko Café on the web so anyone with the link can play it, and first fix what a first-time visitor would notice. The base spec promised "a hosted static build"; milestones 1–3 never shipped one.

**Goals**
1. Live at https://perryong.github.io/neko-cafe/, rebuilt and republished on every push to `main`.
2. Sound stops while the café is paused or the Motion viewer is open, and resumes after.
3. The Mute button's icon shows the muted state (volume-x when muted).
4. Thunder does not override a command the player just gave a cat.
5. The tab has an icon; shared links carry a title and description.
6. The page offers the offline copy (`neko-cafe.html`) as a download.

**Non-goals.** Memory freeing, save-format hardening, accelerated-day hour saving, duplicate names, new cat behavior, a custom domain.

**Anti-goals.** A blank page on Pages (assets resolved from the site root); build output committed to the repo; any new runtime dependency.

**Constraints.** Pages serves from the `/neko-cafe/` sub-path, so the hosted build uses relative asset paths. Static only. Existing tests stay green.

**Approaches.**
- GitHub Actions builds `dist/` and publishes with the official Pages actions — **chosen**: always current, nothing built is committed.
- Push `dist/` to a `gh-pages` branch by hand — goes stale, needs someone to remember.
- Commit `dist/` under `docs/` — build output in history, same staleness.

**Decided with the user.** The five fixes above; night visitors keep the local-time night room with the lamp on.

**Left to the builder.** The thunder grace period; the icon artwork; where the download link sits; workflow details (test gate, Node version).
