import type { RegisteredAddressGeo } from "@workspace/db";

const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

export interface InstantGeoInput {
  lat?: number | null;
  lng?: number | null;
  city?: string | null;
  neighborhood?: string | null;
  cep?: string | null;
  locationAccuracyM?: number | null;
  geohashH3?: string | null;
}

export interface NormalizedGeo {
  lat: number | null;
  lng: number | null;
  city: string | null;
  neighborhood: string | null;
  cep: string | null;
  locationAccuracyM: number | null;
  geohashH3: string | null;
}

/**
 * Codifica coordenadas (lat, lng) em um geohash base32 determinístico.
 * Sem dependências externas; precisão padrão 7 (~150m), adequada para
 * clusterização macro/micro sem expor endereço exato (LGPD).
 */
export function encodeGeohash(lat: number, lng: number, precision = 7): string {
  const safeLat = Math.max(-90, Math.min(90, lat));
  const safeLng = Math.max(-180, Math.min(180, lng));
  const targetLen = Math.max(1, Math.min(12, Math.floor(precision)));

  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;

  let isEven = true;
  let bit = 0;
  let ch = 0;
  let hash = "";

  while (hash.length < targetLen) {
    if (isEven) {
      const mid = (lngMin + lngMax) / 2;
      if (safeLng >= mid) {
        ch |= 1 << (4 - bit);
        lngMin = mid;
      } else {
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (safeLat >= mid) {
        ch |= 1 << (4 - bit);
        latMin = mid;
      } else {
        latMax = mid;
      }
    }

    isEven = !isEven;
    if (bit < 4) {
      bit += 1;
    } else {
      hash += BASE32[ch];
      bit = 0;
      ch = 0;
    }
  }

  return hash;
}

function sanitizeCoord(val: number | null | undefined, min: number, max: number): number | null {
  if (typeof val !== "number" || !Number.isFinite(val)) return null;
  if (val < min || val > max) return null;
  // Mantém até 7 casas decimais (alinhado ao numeric(10,7) do PostgreSQL)
  return Math.round(val * 1e7) / 1e7;
}

function sanitizeAccuracy(val: number | null | undefined): number | null {
  if (typeof val !== "number" || !Number.isFinite(val) || val < 0) return null;
  return Math.round(Math.min(val, 100000) * 100) / 100;
}

function sanitizeText(val: string | null | undefined, maxLen = 120): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

export function normalizeInstantGeo(input?: InstantGeoInput | null): NormalizedGeo {
  if (!input) {
    return {
      lat: null,
      lng: null,
      city: null,
      neighborhood: null,
      cep: null,
      locationAccuracyM: null,
      geohashH3: null,
    };
  }

  const lat = sanitizeCoord(input.lat, -90, 90);
  const lng = sanitizeCoord(input.lng, -180, 180);
  const explicitHash = sanitizeText(input.geohashH3, 32);
  const geohashH3 =
    explicitHash ??
    (lat !== null && lng !== null ? encodeGeohash(lat, lng, 7) : null);

  return {
    lat,
    lng,
    city: sanitizeText(input.city, 120),
    neighborhood: sanitizeText(input.neighborhood, 120),
    cep: sanitizeText(input.cep, 16),
    locationAccuracyM: sanitizeAccuracy(input.locationAccuracyM),
    geohashH3,
  };
}

/**
 * Monta o objeto `registered_address_geo` preservando dados cadastrais do perfil.
 */
export function buildRegisteredAddressGeo(params: {
  zipCode?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  regiaoIbge?: string | null;
  homeLat?: number | null;
  homeLng?: number | null;
}): RegisteredAddressGeo {
  return {
    cep: sanitizeText(params.zipCode, 16),
    bairro: sanitizeText(params.neighborhood, 120),
    cidade: sanitizeText(params.city, 120),
    estado: sanitizeText(params.state, 2)?.toUpperCase() ?? null,
    regiao_ibge: sanitizeText(params.regiaoIbge, 16),
    home_lat: sanitizeCoord(params.homeLat, -90, 90),
    home_lng: sanitizeCoord(params.homeLng, -180, 180),
  };
}

export function deriveRegionAndCityCodes(params: {
  state?: string | null;
  city?: string | null;
}): { regionCode: string; cityCode: string } {
  const regionCode = params.state?.trim() ? `BR-${params.state.trim().toUpperCase().slice(0, 2)}` : "BR";
  const citySlug = params.city?.trim()
    ? params.city
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 40)
    : "*";
  return { regionCode, cityCode: citySlug || "*" };
}
