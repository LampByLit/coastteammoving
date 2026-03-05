# Map route & spots overlay – what we tried

Summary of everything we tried to get the emerald route line and waypoint spots (A, B, 2, 3…) to align correctly on the Geoapify static map.

---

## 1. Static map + route via API (failed)

- **Idea:** Reuse the same Geoapify key and have the **Static Maps API** draw the route and markers.
- **Changes:** Extended `getRouteDistanceKm` to return `{ distanceKm, coordinates }` (route geometry from routing GeoJSON). Added `getRouteMapUrl(waypoints, routeCoordinates)` building a static map URL with:
  - `marker` = pipe-separated markers (A=origin green, B=destination red, numbers for stops).
  - `geometry` = `polyline:lon1,lat1,...;linewidth:4;linecolor:#009B77`.
- **Result:** Map image returned **400 Bad Request**. Error from API: `"marker[0][2] does not match any of the allowed types"` (and geometry also 400 when tested). Concluded the key/plan likely doesn't support markers/geometry on Static Maps, or the parameter format didn't match what the API expects.

---

## 2. Minimal static map (no overlay)

- **Idea:** Drop markers and geometry so the map at least loads.
- **Changes:** Request only `style`, `width`, `height`, `center`, `zoom`, `apiKey`. No `marker`, no `geometry`.
- **Result:** Map loads (200). No route, no spots.

---

## 3. Watermark crop

- **Idea:** Hide the Geoapify attribution bar at the bottom.
- **Changes:** Fixed-height container with `overflow: hidden`; image with `object-fit: cover` and `object-position: top` so the bottom of the image (where the watermark is) is clipped. Tuned height (175px → 145px) so the bar is fully cropped.
- **Result:** Watermark no longer visible; bottom of map is cropped.

---

## 4. Taller map

- **Idea:** Show more of the route.
- **Changes:** Increased requested size to 360×420; container height 365px; same crop so watermark stays hidden.
- **Result:** Map is taller; overlay logic still needed for route/spots.

---

## 5. Route via API again (failed again)

- **Idea:** Put the emerald route back by sending the polyline in the static map URL.
- **Changes:** Re-added `geometry` (polyline from `routeCoordinates`, downsampled, emerald color) to `getRouteMapUrl`.
- **Result:** Map errored again (400). Removed geometry and kept drawing the route client-side.

---

## 6. Client-side SVG overlay (route + spots)

- **Idea:** Don't rely on the Static Maps API for route/markers; draw them in the browser on top of the static image.
- **Changes:**
  - `getRouteMapView(waypoints)` → `{ centerLon, centerLat, zoom }` (same view as the map).
  - `projectToMapPixels(lon, lat, view, width, height)` → Web Mercator: world coords from center+zoom, then offset from image center.
  - Overlay: an SVG with `viewBox="0 0 360 420"`, `preserveAspectRatio="none"`, absolutely positioned over the map. Route = single `<path>` (emerald #009B77). Spots = circles + labels (A, B, 2, 3…).
- **Result:** Route and spots appeared but **did not line up** with the map ("not quite the right size", "spots aren't lining up with their respective addresses").

---

## 7. Tweaking the projection (center + zoom)

Tried to fix alignment by changing how we go from lon/lat to pixel:

- **Geoapify's Mercator formula:** Switched to their documented latitude formula: `y = (0.5 - log((1+sin φ)/(1-sin φ)) / (4π)) × scale` with φ in radians.
- **Tile size:** Tried **512** instead of 256 (Geoapify's default tile size). Then reverted to **256** and 1:1 world-to-image.
- **Scale factor:** Tried scaling world-to-image by `width/worldSize` and `height/worldSize`; reverted (overlay was too compressed).
- **Y-axis flip:** Tried `y = height/2 - (yWorld - cyWorld)`; reverted (wrong direction for north-up).
- **Result:** Spots/route still misaligned ("spots aren't lining up").

---

## 8. Bounding box (area) instead of center + zoom

- **Idea:** Remove zoom/center ambiguity by making the **map** and **overlay** use the same geographic rectangle.
- **Changes:**
  - **Map:** Request map with `area=rect:minLon,maxLat,maxLon,minLat` (northwest, then southeast corner). Bbox = waypoints' extent + 15% padding. No `center` or `zoom`.
  - **Overlay:** `projectToMapPixels` now bbox-based:
    - `x = (lon - minLon) / (maxLon - minLon) * width` (linear in longitude).
    - `y` from Mercator latitude: map `maxLat` → top of image (y=0), `minLat` → bottom (y=height).
- **Result:** Alignment improved (route and some markers in roughly the right regions) but **still off**: e.g. destination marker B appeared east of Nanaimo instead of at the actual destination (e.g. Port Alberni when it's a round trip). User summarized as "fail."

---

## What's in place now

- **Map:** Geoapify Static Map, 360×420, requested with **area=rect** (bbox + padding). Watermark cropped with CSS.
- **Overlay:** SVG with bbox-based projection: route path (emerald) + waypoint circles (A, B, 2, 3…).
- **Routing:** Same app; `getRouteDistanceKm` returns distance and route geometry; overlay uses that geometry and the waypoints from the form.

---

## What we didn't try

- **Static Maps with POST:** Sending markers/geometry in the request body to avoid URL length/encoding issues (might avoid 400 with markers/geometry).
- **Different map provider:** Use a different static-map or tile API that accepts overlay params we can get working.
- **Interactive map (Leaflet/MapLibre):** Replace the static image with a real map and draw route + markers in the library's coordinates (would align by design).
- **Manual calibration:** Let the user tweak a scale/offset (e.g. in settings) to nudge the overlay until it matches.
