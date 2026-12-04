/**
 * Map anchors for EIA-930 balancing authority codes.
 * Longitude and latitude place a dot. They are not a measured electrical figure.
 */

export type BaAnchor = { id: string; name: string; lon: number; lat: number }

export const BA_ANCHORS: BaAnchor[] = [
  { id: 'CISO', name: 'California ISO', lon: -119.7, lat: 37.2 },
  { id: 'BANC', name: 'Balancing Authority of Northern California', lon: -121.4, lat: 38.7 },
  { id: 'LDWP', name: 'Los Angeles Department of Water and Power', lon: -118.2, lat: 34.2 },
  { id: 'IID', name: 'Imperial Irrigation District', lon: -115.5, lat: 33.0 },
  { id: 'TIDC', name: 'Turlock Irrigation District', lon: -120.85, lat: 37.5 },
  { id: 'ERCO', name: 'ERCOT', lon: -99.3, lat: 31.4 },
  { id: 'PJM', name: 'PJM', lon: -78.8, lat: 40.1 },
  { id: 'MISO', name: 'MISO', lon: -91.0, lat: 41.6 },
  { id: 'NYIS', name: 'New York ISO', lon: -75.5, lat: 42.9 },
  { id: 'ISNE', name: 'ISO New England', lon: -71.6, lat: 43.4 },
  { id: 'SWPP', name: 'Southwest Power Pool', lon: -97.5, lat: 37.2 },
  { id: 'TVA', name: 'Tennessee Valley Authority', lon: -86.3, lat: 35.6 },
  { id: 'SOCO', name: 'Southern Company', lon: -85.0, lat: 32.8 },
  { id: 'FPL', name: 'Florida Power and Light', lon: -80.8, lat: 26.6 },
  { id: 'FPC', name: 'Duke Energy Florida', lon: -82.1, lat: 28.6 },
  { id: 'TEC', name: 'Tampa Electric', lon: -82.4, lat: 27.9 },
  { id: 'JEA', name: 'JEA', lon: -81.7, lat: 30.3 },
  { id: 'BPAT', name: 'Bonneville Power Administration', lon: -120.5, lat: 45.6 },
  { id: 'PACW', name: 'PacifiCorp West', lon: -122.6, lat: 44.2 },
  { id: 'PACE', name: 'PacifiCorp East', lon: -111.5, lat: 40.4 },
  { id: 'PSEI', name: 'Puget Sound Energy', lon: -122.0, lat: 47.4 },
  { id: 'SCL', name: 'Seattle City Light', lon: -122.3, lat: 47.6 },
  { id: 'IPCO', name: 'Idaho Power', lon: -115.2, lat: 43.6 },
  { id: 'NEVP', name: 'NV Energy', lon: -116.8, lat: 38.5 },
  { id: 'AZPS', name: 'Arizona Public Service', lon: -111.8, lat: 34.3 },
  { id: 'SRP', name: 'Salt River Project', lon: -111.9, lat: 33.4 },
  { id: 'PNM', name: 'Public Service Company of New Mexico', lon: -106.4, lat: 34.6 },
  { id: 'PSCO', name: 'Public Service Company of Colorado', lon: -105.5, lat: 39.1 },
  { id: 'NWMT', name: 'NorthWestern Energy', lon: -110.5, lat: 46.6 },
  { id: 'PGE', name: 'Portland General Electric', lon: -122.8, lat: 45.4 },
  { id: 'DUK', name: 'Duke Energy Carolinas', lon: -80.9, lat: 35.4 },
  { id: 'CPLE', name: 'Duke Energy Progress East', lon: -78.2, lat: 35.4 },
  { id: 'CPLW', name: 'Duke Energy Progress West', lon: -82.2, lat: 35.4 },
  { id: 'SCEG', name: 'Dominion Energy South Carolina', lon: -81.0, lat: 33.9 },
  { id: 'LGEE', name: 'LG&E and KU', lon: -85.4, lat: 37.8 },
  { id: 'AECI', name: 'Associated Electric Cooperative', lon: -92.6, lat: 37.9 },
  { id: 'SPA', name: 'Southwestern Power Administration', lon: -94.6, lat: 35.2 },
  { id: 'WACM', name: 'WAPA Rocky Mountain', lon: -105.8, lat: 39.6 },
  { id: 'WALC', name: 'WAPA Desert Southwest', lon: -112.4, lat: 34.6 },
  { id: 'WAUW', name: 'WAPA Upper Great Plains', lon: -100.4, lat: 46.2 },
]

const ANCHOR_BY_ID = new Map(BA_ANCHORS.map((b) => [b.id, b]))

export function baAnchor(id: string): BaAnchor | undefined {
  return ANCHOR_BY_ID.get(id)
}

/** Balancing authorities whose footprint is one state in EIA-930. */
export const STATE_PRIMARY_BA: Record<string, { id: string; note: string }> = {
  CA: {
    id: 'CISO',
    note: 'CAISO (CISO) only. BANC, LADWP, IID, and Turlock report as their own balancing authorities and are not included.',
  },
  TX: { id: 'ERCO', note: 'ERCOT (ERCO).' },
  NY: { id: 'NYIS', note: 'NYISO (NYIS).' },
}
