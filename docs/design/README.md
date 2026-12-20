# SİMBİYOZ design brief — web first

> 2026-12-20, kullanıcı kararı: 3D harita gerçek Antalya OSB yerleşimiyle low-poly yapılır; bunun için Three.js kullanılır. Sahne renkleri ve firma konum kuralları için [lowpoly-map-v2.md](lowpoly-map-v2.md) geçerlidir. Renkler: lacivert menü, kırık beyaz zemin, mercan vurgu. Aşağıdaki Three.js ve soluk mavi-gri palet maddeleri bu kararla değişti. Ayrıntı: [lowpoly.md](lowpoly.md).

## Reference images (concepts, not data)

- [01 — Network map](references/01-network-map.webp): simple default dashboard, central map and narrow opportunities panel.
- [02 — AI material search](references/02-ai-material-search.webp): user query reshapes the main workspace, contextual map with highlighted source and matching nodes, comparison.
- [03 — AI energy analysis](references/03-ai-energy-analysis.webp): query-specific mapped layer, chart, analysis and actions.
- [04 — AI ecosystem map](references/04-ai-ecosystem-map.webp): default geographic layout and 2D/3D/layers controls.
- [05 — Mobile direction](references/05-mobile-reference.webp): blue/white assistant-first visual language; mobile phase later.

Compressed WebP previews of user's generated design concepts. No visual claim that these are actual aerial photographs, exact ASBAŞ buildings, real company positions, verified energy readings, actual availability or logos. Do NOT hard-code their values, bake screenshots into HTML, use their maps as interactive maps, or show fabricated real company evidence.

## Design system
- SİMBİYOZ as product name; SanayiHub repo. Turkish UI. Light white/off-white canvas; subtle cool blue-gray side/background (#F3F6FB), surface white, strong navy text (#0F1930), muted slate (#596579), primary cobalt blue (#1556E8 or accessible equivalent); green for validated positive outcomes, amber for pending/unknown, red for actual alerts, never rely on color alone.
- Compact consistent typography (system/Geist/approved local font), 8px spacing grid, 10–14px radii, thin borders, restrained shadows. No gradients everywhere, excessive cards, giant hero, badge clutter, decorative numbering, fake metric counters, needless explanation, icon spam or filler copy.
- Layout at 1440: ~220px collapsible left nav, main fluid, ~300–340px right panel only where useful. Main default map should dominate; one global AI command input and zone selector, 2D/3D control. At most three real metrics in a single strip; right side at most 3 contextual opportunities. Mobile web stack/map/list tab and drawer; no horizontal overflow. Use accessible touch/focus states and reduced motion. Keep extra charts on relevant pages not home.
- Side navigation: Ana Sayfa, Firma Ağı, Kaynak Pazarı, Operasyonlar, Analitik; Mesajlar, Ayarlar bottom. Subnavigation inside modules (Talepler, Eşleşmeler, Teklifler, Lojistik etc). Admin routes role-gated. No dead links: functional page or visibly deferred, not fake button.

## AI-responsive workspace (high priority)
Top input always accessible: type prompt, send, optional Turkish speech-to-text where browser permits (explicit mic action/permission, show transcript before submit, text fallback). On submit a small loading/abort state; API returns validated structured response with intent, allowed entity IDs, cards, evidence, view mode and optional draft; never model-generated HTML/JS/routes. Keep original query/follow-up, reset to default, error/empty/disabled states.
- default: 04/01; zone, map and opportunities.
- resource_match: 02; keep map, focus source/eligible candidate IDs, highlight direction/source vs target legend, right ranked cards with source/target need, quantity/unit, distance type, score components and missing constraints. Compare candidates and draft listing/offer routes (confirmation before write). Show demo vs real.
- energy_analysis: 03; switch allowed energy layer, time window, period/units/coverage, chart and contextual insight. If no readings, show unknown/empty + import action; no invented numbers. Demo energy chart must be explicitly demo.
- ecosystem_query: filter actual firms and edges, show relevant counts from API. 
- offers/logistics/summary: appropriate table/detail or route panel. General assistant conversation is separate from matching engine; verified tools only.
- No provider available: deterministic intent detection / explicit quick actions + local API still work. Show "Kural tabanlı" instead of claiming Gemini ran. Unrecognized prompt: explain capabilities and show choices. No effect-triggered paid call.

## 2D and 3D map — implement now
Choose MapLibre GL JS (single map engine; browser-only lazy import) for pitched 3D building footprint extrusions and 2D top-down. Validate library compatibility in current repo. Avoid adding Three.js or Cesium unless measured requirement; no need for photoreal render for first release.
- Data contract: geospatial features (GeoJSON WGS84 coordinates) with facility ID, polygon/point, height/source and verification; directional connection line geometry with match/source/target ID + state; energy reading layer from actual coverage. Map accessible feature/list selection synchronized.
- 2D toggle pitch=0 / 3D pitched camera, extruded polygon layer, mouse pan/zoom, zoom controls, rotate/reset, fullscreen if supported, legends and toggles (firmalar, bağlantılar, enerji), select/hover popup and detail side panel; highlight relevant AI results only, fit bounds. Edges and buildings must be interactive, actual rendering not screenshot. No fixed guessed positions for real companies.
- Prefer licensed and attribution-compliant geodata/configurable map style. Do not depend on a secret map key or paid imagery for demo; never scrape protected tiles. If no approved basemap or real geometry, use local schematic style + local synthetic GeoJSON building polygons, roads and coastline if useful; distinctly labelled "Temsili 3D bölge — demo", not real ASBAŞ map. No arbitrary guessed actual building heights/coordinates. Never label concept image as satellite.
- Real data missing coordinates: list entry and request verification; no fake marker. 3D verified or sourced height only; synthetic heights for demo only. Distance straight-line vs road declared; route estimate vs actual distinct.
- Map must render on client after SSR, clean event listeners on unmount, no duplicate map instances, support WebGL failure as accessible list/table fallback. No external map traffic by default in demo. On mobile/resized viewport ensure map canvas reachable. Controls keyboard accessible. 
- Demo seed at least 6 synthetic facilities, with two compatible aluminium candidates, one rejected by grade/unknown, linked resource flows, example energy series/unknown, and graph highlighting; clearly label all demo data everywhere, separate from research.
- 3D milestone: screenshot/record test actual map at 2D and pitched 3D, rotate and click a building, run material query, verify two appropriate highlights and right panel, switch energy layer, verify no-data legend and reset. Try WebGL unsupported fallback. A single image placeholder does not satisfy acceptance.

## Visual QA
At 1440×900 and 390×844 verify real rendering of dashboard, 3D, material query view, energy view, marketplace/detail, forms/dialogs. No clipping, excess blank panels, duplicated copy, overflowing charts/map overlays. Test via available local playwright/browser only when available; save small notes/screenshots if useful; no real/private data in screenshots. Avoid repeating expensive screenshot inspection unnecessarily.
