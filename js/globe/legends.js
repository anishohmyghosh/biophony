// Legends for the underlay layers, from NASA GIBS' own colour maps (gibs.earthdata.nasa.gov/colormaps/v1.3), so they draw as real UI instead of images.
export const LEGENDS = {
 "eco": {
  "title": "Ecosystem type",
  "src": "MODIS land cover",
  "classes": [
   [
    "#218a21",
    "Evergreen Needleleaf Forests"
   ],
   [
    "#31cc31",
    "Evergreen Broadleaf Forests"
   ],
   [
    "#98cc31",
    "Deciduous Needleleaf Forests"
   ],
   [
    "#96fa96",
    "Deciduous Broadleaf Forests"
   ],
   [
    "#8dba8d",
    "Mixed Forests"
   ],
   [
    "#ba8d8d",
    "Closed Shrublands"
   ],
   [
    "#f5deb3",
    "Open Shrublands"
   ],
   [
    "#daeb9d",
    "Woody Savannas"
   ],
   [
    "#ffd500",
    "Savannas"
   ],
   [
    "#f0b967",
    "Grasslands"
   ],
   [
    "#4783b5",
    "Permanent Wetlands"
   ],
   [
    "#faef73",
    "Croplands"
   ],
   [
    "#ff0000",
    "Urban and Built-up Lands"
   ],
   [
    "#999356",
    "Cropland/Natural Vegetation Mosaics"
   ],
   [
    "#ffffff",
    "Permanent Snow and Ice"
   ],
   [
    "#bfbfbd",
    "Barren"
   ],
   [
    "#86cae3",
    "Water Bodies"
   ],
   [
    "#646464",
    "Unclassified"
   ]
  ]
 },
 "anthro": {
  "title": "Human-shaped biomes",
  "src": "Anthromes",
  "classes": [
   [
    "#a80000",
    "Urban"
   ],
   [
    "#ff0000",
    "Dense settlements"
   ],
   [
    "#0070ff",
    "Rice villages"
   ],
   [
    "#00c5ff",
    "Irrigated villages"
   ],
   [
    "#00ffc5",
    "Cropped pastoral villages"
   ],
   [
    "#ff73df",
    "Pastoral villages"
   ],
   [
    "#a900e6",
    "Rainfed villages"
   ],
   [
    "#ff00c5",
    "Rainfed mosaic villages"
   ],
   [
    "#70a800",
    "Residential irrigated cropland"
   ],
   [
    "#98e600",
    "Residential rainfed mosaic"
   ],
   [
    "#e6e600",
    "Populated irrigated cropland"
   ],
   [
    "#d1ff73",
    "Populated rainfed cropland"
   ],
   [
    "#ffff73",
    "Remote cropland"
   ],
   [
    "#e69800",
    "Residential rangeland"
   ],
   [
    "#ffd37f",
    "Populated rangeland"
   ],
   [
    "#ffebaf",
    "Remote rangeland"
   ],
   [
    "#2ed16f",
    "Populated forest"
   ],
   [
    "#9ed7c2",
    "Remote forest"
   ],
   [
    "#cdffcd",
    "Wild forest"
   ],
   [
    "#ebffeb",
    "Sparse trees"
   ],
   [
    "#e1e1e1",
    "Barren"
   ]
  ]
 },
 "ndvi": {
  "title": "Vegetation greenness",
  "src": "MODIS NDVI",
  "ramp": [
   "#f1ecec",
   "#ddd5cc",
   "#d1c0ac",
   "#b09b89",
   "#a58469",
   "#b0cf69",
   "#80b005",
   "#529800",
   "#398701",
   "#126e00",
   "#005a00",
   "#001801"
  ],
  "min": "Bare",
  "max": "Dense green"
 },
 "canopy": {
  "title": "Canopy height",
  "src": "GEDI lidar",
  "ramp": [
   "#e1e1e1",
   "#e5dbcd",
   "#a4c63d",
   "#87b30b",
   "#64a601",
   "#539701",
   "#3e8a01",
   "#297d01",
   "#126e01",
   "#006000",
   "#003c00",
   "#001000"
  ],
  "min": "0 m",
  "max": "45 m +"
 },
 "foot": {
  "title": "Human footprint",
  "src": "roads, land use, population",
  "ramp": [
   "#38a800",
   "#55ff00",
   "#eeff00",
   "#ffbb00",
   "#ffb885",
   "#ff8585",
   "#ff2f2f",
   "#ed001a",
   "#c60055",
   "#970076",
   "#4b003b",
   "#040003"
  ],
  "min": "0",
  "max": "100"
 }
};
