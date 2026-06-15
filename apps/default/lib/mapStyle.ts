/**
 * The ONE Velo map style, shared by every map in the app (owner dashboard +
 * tracking, dispatch preview, rider route map, customer tracking) so the brand
 * stays consistent across roles.
 *
 * Dark navy, with street names and locality labels KEPT — owners and riders
 * need to read out "your rider is on X street" to customers. Business POI
 * clutter and transit are hidden.
 */
export const VELO_MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#101b2c" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#9fb3c8" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#101b2c" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  // Area / neighbourhood names — brighter so they stand out
  {
    featureType: "administrative.locality",
    elementType: "labels.text.fill",
    stylers: [{ color: "#dbe7f5" }],
  },
  {
    featureType: "administrative.neighborhood",
    elementType: "labels.text.fill",
    stylers: [{ color: "#c4d3e6" }],
  },
  // Hide business clutter, keep parks as landmarks
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  {
    featureType: "poi.park",
    elementType: "geometry",
    stylers: [{ color: "#16352a" }],
  },
  {
    featureType: "poi.park",
    elementType: "labels.text.fill",
    stylers: [{ color: "#74a98a" }],
  },
  // Roads — readable street names
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#33455e" }],
  },
  {
    featureType: "road",
    elementType: "labels.text.fill",
    stylers: [{ color: "#b3c3d9" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#46618a" }],
  },
  {
    featureType: "road.highway",
    elementType: "labels.text.fill",
    stylers: [{ color: "#e3edf9" }],
  },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#0a1320" }],
  },
  {
    featureType: "water",
    elementType: "labels.text.fill",
    stylers: [{ color: "#51719c" }],
  },
];
