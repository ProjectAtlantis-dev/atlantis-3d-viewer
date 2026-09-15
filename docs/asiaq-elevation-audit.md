# Asiaq building and ground elevation audit

Inspected 2026-09-15. This is a source-data investigation, not a terrain correction.
The synthetic foundation pads added earlier in this session were removed from
`atlantis-mcp-terrain`; that checkout returned to a clean Git status.

## Findings from the actual cached archives

Read the SHP layer inventories and DBF building/contour attributes in all 18 ZIPs
under `atlantis-mcp-terrain/python-server/dynamic_functions/Terrain/Asset/grundkort`.
These counts describe the local copies, not necessarily the latest provider data.

- Every archive includes `HOEJDEKURVE` (elevation contours).
- Every building record has `maalepunkt=Tagudhæng`: roof overhang. The polygon
  describes the roof edge; it is not a surveyed wall-base footprint.
- No dedicated foundation-pad, DTM, terrain-point, mask, or breakline layer was
  found by name in these SHP inventories. This does not establish that those
  products are unavailable elsewhere or that generic layers contain no useful
  construction details.
- Building attributes do not supply a foundation height. The inspected schema
  contains IDs, locality, measurement type, building type/use, edit metadata,
  and building number.

| Local archive | Buildings | Contours | Contour height reference |
| --- | ---: | ---: | --- |
| Nuuk (0600NUK) | 4,206 | 17,678 | 6,961 LokalMSL; 10,717 GVR2016 |
| Narsaq (0300NAR) | 1,132 | 2,994 | LokalMSL |
| Aappilattoq (0102APL) | 97 | 2,091 | LokalMSL |

The other 15 cached archives also label all their contours LokalMSL.

Examined geometry Z arrays for these three settlements. Contours contain actual
3D coordinates, not just layer names. Nuuk has 8,404,022 contour vertices.
A small number of Nuuk and Narsaq contour records have varying vertex Z;
validate geometry against the `kote` attribute before ingestion.

Other currently ignored data include `PLADS` (surfaced-area edge lines),
`VEJKANT` (road edges), `BYGNINGSDETALJE`, and `BYGVAERK`. Nuuk has 5,594 PLADS
features and 574 VEJKANT features, with varying vertex elevations. These may
constrain local terrain, but a generic construction/detail polygon must not be
assumed to represent a flat building foundation.

## What the current importer does

`Asset/acquisition.py` downloads the whole Asiaq technical-base-map SHP ZIP.
`Asset/rebuild.py` imports BYGNING, VEJMIDTE, and STIMIDTE only. It ignores the
contours and other layers above.

Building `groundZ` comes from the terrain grid near the building's mean vertex
position, using cached terrain or `fetch_best_dem`. That provider path acquires
ArcticDEM, then Copernicus; both publish EGM2008 heights. The importer caps the
sample at 0.5 m below the lowest roof vertex. It is an estimate, not an Asiaq
foundation measurement.

The building importer transforms X/Y from local GR96 UTM to EPSG:3413 but retains
source Z unchanged. It does not convert or record the building vertical datum.

## Provider documentation and the vertical datum problem

Asiaq's [June 2026 height-reference table](https://kortforsyning.asiaq.gl/files/Oversigt%20hoejdereference%20hoejdekurver%20i%20GK24.pdf)
identifies current GK24 vector heights as GVR2016. Most settlement contours are
in local mean sea level (LokalMSL); the document also provides settlement-specific
mean differences between those systems. Nuuk has more than one listed local
area. The cached Nuuk contours contain both references despite the summary table
listing GVR2016, so preserve the per-feature reference.

Our EGM2008 terrain and unchanged Asiaq building elevations are therefore not
explicitly in a common vertical reference. The size of the resulting error has
not been measured here. LocalMSL/GVR2016 offsets alone do not convert to EGM2008.

Asiaq's [base-map product description](https://kortforsyning.asiaq.gl/Downloads/EN_Product_Description_Basemap.pdf)
also advertises a digital terrain model. A separate usable DTM download was not
located in the inspected Nuuk SHP/GDB directory listings; availability, coverage,
and format remain to be established.

The [older object catalog](https://www.asiaq-greenlandsurvey.gl/wp-content/uploads/2018/05/Grundkort_Objektkatalog-udg112.pdf)
lists terrain points, breaklines, and building masks. A building mask there is a
copy of a building for DTM processing, not a specified flat pad at foundation
height. Its older schema must not be treated as the contents of today's GK24
archives.

## Implementation direction supported by the evidence

1. Establish and test a common vertical datum for terrain and building Z.
2. Ingest the existing contour elevations with per-feature source references;
   investigate the provider DTM before reconstructing a surface from contours.
3. Validate which ground-level edge features can constrain interpolation near
   buildings, retaining their measured slopes.
4. Derive building wall bases from the corrected local terrain. Any interpolation
   under a roof remains inferred and should retain that provenance.
5. Consider synthetic flattening only for a demonstrated remaining need. The
   source data inspected here does not justify a universal flat foundation pad.
