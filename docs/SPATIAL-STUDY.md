# Inspect the town and bring a result back

This guide covers the 0.4.0 development build. [日本語](SPATIAL-STUDY.ja.md)

## Try the inspector

1. Load a town. Open **Inspect places and layers** in the settings.
2. Set **Features** to **Buildings** and **Radius** to 80 metres. Press **Search near me** and **Show search area**. A cross marks the centre and dashes mark the search radius. Use **Pick on map** to try another point on the ground.
3. Select a result. Compare its height and source with the floor count and use. **View from above** frames a single feature. **Walk nearby** places the character at an accessible spot near the feature if one can be found.
4. Change **Height source** or clear **Include estimated heights**. A town without PLATEAU data returns zero matches for that source.
5. Press **Try a sample**. Move the clock from morning to noon to 18:00. The three counts are fictional.
6. Close the inspector to remove the overlay while retaining the study. Use **Clear all** to release the selection and imported data.

A search measures the shortest horizontal distance to the point, line or occupied polygon. A point inside a building is zero metres away. Courtyards are excluded. Walking distances require a separate network analysis. Orbit mode shows markers through roofs. At street level they can be occluded. Overlays do not become obstacles or appear in the town GLB.

Each field can have a value, unit, source, method, status and accuracy. Missing accuracy is null. A recorded OSM height tag or PLATEAU attribute does not certify an independent survey. Tile render heights and unverified inputs can be provided. Point cloud estimates, procedural heights and inferred uses are estimated. Transformations can be derived. A custom model has a separate modelled height. Unknown values are labelled unknown. Excluding estimates may still leave unverified inputs. Specify the required source and status in an analysis. Treat shape keys as provisional when a stable source ID is unavailable. Never silently join them across different extents or map editions.

## Bring in a file

Choose **CSV coordinates**, then **CSV, GeoJSON or study**. The [point example](../examples/sample-points.csv) works in city coordinates. Open [the path and polygon example](../examples/sample-path.geojson) near 35.7053 N, 139.6497 E. Both are fictional examples and provide no navigation guidance.

Use UTF-8 CSV with a header. Only the coordinate columns are mandatory. Optional columns include id, label, time, value, unit and source. Times are local HH:MM, HH:MM:SS or seconds since midnight. Each layer displays all rows at its latest timestamp at or before the current clock time, plus timeless rows. There is no interpolation or carry-forward per individual point. A blank value is missing. Zero is a number. The panel reports records outside the town and clipped items.

* city uses x east and z south in metres from the town origin. Use this for scene coordinates passed to Twin unchanged.
* twin is for x,z derived by Twin's own geographic conversion. Its north scale uses 111320 metres per degree versus 111132 in City.
* lat,lon or latitude,longitude provide geographic coordinates. Automatic mode tries these before x,z.
* For [EPSG:3857](https://epsg.io/3857) and [EPSG:6677](https://epsg.io/6677) select the CRS explicitly and provide easting and northing columns. The array API accepts east then north for 3857 and north then east for 6677.
* [GeoJSON](https://www.rfc-editor.org/rfc/rfc7946) uses longitude then latitude. Use Point, LineString, Polygon or their Multi variants. Close all rings. The display uses town ground height.

Use city coordinates for a town without a geographic origin. The geographic transform is a local approximation. Verify the area of use of Japan Plane Rectangular Zone IX and [the applicable geodetic reference](https://www.gsi.go.jp/sokuchikijun/datum-main.html) before use. There is no epoch, datum or vertical transformation.

## Run a local calculation

Save **Scene JSON**. Run [the example](../examples/spatial-study.mjs) from the project root.

~~~sh
node examples/spatial-study.mjs town.scene.json > result.study.json
~~~

Omit the input argument to try the bundled fictional town. Five footprints are within 40 m of its origin and 26 within 80 m. With the same town open, import result.study.json. Toggle the 40 m and 80 m result layers. A marker is placed at the bounding box centre. It may fall outside the circle when part of its building intersects the circle.

In the browser, query the active town from the developer console.

~~~js
const study = window.hakoniwa.study
const result = study.search({
  layer: 'building', at: [0, 0], radius: 80,
  attribute: 'height', status: 'recorded', min: 5
})
console.table(result.hits.map(({feature, distance}) =>
  ({id: feature.key, distance, ...feature.fields.height})))
~~~

Use bounds in [west x, north z, east x, south z] order. The layers are building, road, transport, area, water and poi. Road uses rendered roads. Transport preserves input routes including underground sections. Route completeness and driveability are unverified.

## Reproduce a study

**Save study** writes the query, selection, conditions, input layers and parameters to JSON. Save the scene separately. Load the same town and preset, then import the study. A mismatch in origin, extent or revision prevents restoration. The file does not record camera paths.

The study includes the complete input files, even unused columns and out-of-bounds rows. Remove personal or restricted data before import. Processing takes place in your browser. Place searches and fetching a town can still require a network connection. Study files contain data and cannot install executable plug-ins.

## Reproduce the Koenji query

Extract koenji.json from the shared ZIP and run `node tools/verify-study.mjs /path/to/koenji.json` from the source root.
The 80 m search is centered on the map origin, not the avatar.
Of 65 buildings, 25 remain after removing estimated heights, including 21 with PLATEAU heights.
The sample 3.2 m value comes from the 2025 Suginami dataset.
Rebuilding without regional data returns 66 buildings, four after excluding estimated heights and zero attributed to PLATEAU.
The building set itself can change, so the counts do not measure accuracy.
