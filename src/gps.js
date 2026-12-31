/**
 * GPS coordinates, display modes and reverse-geocoding providers.
 *
 * Coordinates come from the photo's EXIF (WGS-84). Providers that accept
 * WGS-84 directly are given the raw values; Chinese providers that expect
 * GCJ-02 receive a converted copy. API keys live only in localStorage and are
 * never written into presets, exported files or the photo metadata.
 */

export const GPS_DISPLAY_MODES = [
  { id: 'coordinates', label: '经纬度' },
  { id: 'coarse', label: '粗略位置' },
  { id: 'detailed', label: '细致位置' },
];

export const GPS_COARSE_LEVELS = [
  { id: 'province', label: '省' },
  { id: 'city', label: '市' },
  { id: 'district', label: '区县' },
  { id: 'street', label: '街道 / 乡镇' },
];

export const GPS_SEPARATORS = [
  { id: 'space', label: '空格', value: ' ' },
  { id: 'none', label: '无', value: '' },
  { id: 'comma', label: '逗号', value: ', ' },
];

export const GPS_UNKNOWN_ADDRESS = '未知地址';

export const GPS_PROVIDERS = [
  {
    id: 'bigdatacloud',
    name: 'BigDataCloud',
    requiresKey: false,
    scope: '全球',
    officialUrl: 'https://www.bigdatacloud.com/free-api/free-reverse-geocode-to-city-api',
    keyUrl: '',
    docsUrl: 'https://www.bigdatacloud.com/free-api/free-reverse-geocode-to-city-api',
    note: '免费客户端逆地理编码，无需 API KEY。',
  },
  {
    id: 'amap',
    name: '高德地图',
    requiresKey: true,
    scope: '中国',
    officialUrl: 'https://lbs.amap.com/',
    keyUrl: 'https://console.amap.com/dev/key/app',
    docsUrl: 'https://lbs.amap.com/api/webservice/guide/api/georegeo',
    note: '中国地址解析效果好，需要高德开放平台的 Web 服务 API KEY。',
  },
  {
    id: 'baidu',
    name: '百度地图',
    requiresKey: true,
    scope: '中国',
    officialUrl: 'https://lbsyun.baidu.com/',
    keyUrl: 'https://lbsyun.baidu.com/apiconsole/key',
    docsUrl: 'https://lbsyun.baidu.com/faq/api?title=webapi/guide/webservice-geocoding',
    note: '中国地址解析，需要百度地图开放平台的浏览器端 AK。',
  },
  {
    id: 'tencent',
    name: '腾讯位置服务',
    requiresKey: true,
    scope: '中国',
    officialUrl: 'https://lbs.qq.com/',
    keyUrl: 'https://lbs.qq.com/dev/console/application/mine',
    docsUrl: 'https://lbs.qq.com/service/webService/webServiceGuide/webServiceGcoder',
    note: '中国地址解析，需要腾讯位置服务 Key。',
  },
  {
    id: 'mapbox',
    name: 'Mapbox',
    requiresKey: true,
    scope: '全球',
    officialUrl: 'https://www.mapbox.com/',
    keyUrl: 'https://account.mapbox.com/access-tokens/',
    docsUrl: 'https://docs.mapbox.com/api/search/geocoding/',
    note: '全球地址，需要 Mapbox access token。',
  },
  {
    id: 'opencage',
    name: 'OpenCage',
    requiresKey: true,
    scope: '全球',
    officialUrl: 'https://opencagedata.com/',
    keyUrl: 'https://opencagedata.com/api',
    docsUrl: 'https://opencagedata.com/api',
    note: '全球地址，需要 OpenCage API KEY。',
  },
  {
    id: 'nominatim',
    name: 'OpenStreetMap Nominatim',
    requiresKey: false,
    scope: '全球',
    officialUrl: 'https://nominatim.openstreetmap.org/',
    keyUrl: '',
    docsUrl: 'https://operations.osmfoundation.org/policies/nominatim/',
    note: '无需 API KEY；公共实例有频率限制，部分网络环境可能无法访问。',
  },
];

const API_KEY_PREFIX = 'versomark.gps.api-key.';
const REQUEST_TIMEOUT_MS = 10000;
const ERROR_RETRY_MS = 60000;
let apiKeyEpoch = 0;
let changeHandler = null;
const locationCache = new WeakMap();
const MAX_ERROR_LENGTH = 160;

function normalizeErrorText(value) {
  if (Array.isArray(value)) {
    return normalizeErrorText(value.filter(Boolean).join(' '));
  }
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function shortErrorText(value) {
  return normalizeErrorText(value).slice(0, MAX_ERROR_LENGTH);
}

function providerFailure(providerName, detail, fallback = '请求失败') {
  const message = shortErrorText(detail);
  return new Error(`${providerName}：${message || fallback}`);
}

function payloadErrorText(payload) {
  if (!payload || typeof payload !== 'object') return '';
  const candidates = [
    payload.message,
    payload.msg,
    payload.error,
    payload.error_message,
    payload.info,
    payload.reason,
    payload.status?.message,
    payload.status?.error,
  ];
  for (const candidate of candidates) {
    const text = shortErrorText(candidate);
    if (text) return text;
  }
  return '';
}

function providerByIdInternal(id) {
  return GPS_PROVIDERS.find((provider) => provider.id === id) || null;
}

export function gpsProviderById(id) {
  return providerByIdInternal(id);
}

export function normalizeGpsSettings(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const provider = providerByIdInternal(source.provider)
    ? source.provider
    : GPS_PROVIDERS[0].id;
  const displayMode = GPS_DISPLAY_MODES.some((mode) => mode.id === source.displayMode)
    ? source.displayMode
    : 'coordinates';
  const rawLevels = Array.isArray(source.levels)
    ? source.levels
    : ['province', 'city', 'district'];
  const levels = [];
  for (const level of GPS_COARSE_LEVELS) {
    if (!rawLevels.includes(level.id)) break;
    levels.push(level.id);
  }
  const separator = GPS_SEPARATORS.some((entry) => entry.id === source.separator)
    ? source.separator
    : 'space';
  const showCountry = source.showCountry === true;
  return { displayMode, provider, levels, separator, showCountry };
}

export function getGpsApiKey(providerId) {
  if (!providerByIdInternal(providerId)) return '';
  try {
    return String(localStorage.getItem(`${API_KEY_PREFIX}${providerId}`) || '').trim();
  } catch {
    return '';
  }
}

export function setGpsApiKey(providerId, value) {
  if (!providerByIdInternal(providerId)) return false;
  const key = String(value ?? '').trim();
  try {
    if (key) localStorage.setItem(`${API_KEY_PREFIX}${providerId}`, key);
    else localStorage.removeItem(`${API_KEY_PREFIX}${providerId}`);
  } catch {
    return false;
  }
  apiKeyEpoch += 1;
  return true;
}

export function providerRequiresKey(provider) {
  return Boolean(provider?.requiresKey);
}

export function setGpsLocationChangeHandler(handler) {
  changeHandler = typeof handler === 'function' ? handler : null;
}

function notifyLocationChange(meta) {
  if (!changeHandler) return;
  try {
    changeHandler(meta);
  } catch {
    /* A stale render listener must never break geocoding. */
  }
}

export function getGpsCoordinates(meta) {
  const raw = meta?.gps;
  if (!raw || typeof raw !== 'object') return null;
  const latitude = Number(raw.latitude);
  const longitude = Number(raw.longitude);
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }
  return { latitude, longitude };
}

function coordinatePart(value, positive, negative) {
  return `${Math.abs(value).toFixed(6)}°${value >= 0 ? positive : negative}`;
}

export function formatGpsCoordinates(meta) {
  const coordinates = getGpsCoordinates(meta);
  if (!coordinates) return '';
  return `${coordinatePart(coordinates.latitude, 'N', 'S')}, ${coordinatePart(coordinates.longitude, 'E', 'W')}`;
}

/** WGS-84 -> GCJ-02 (used only for AMap / Tencent reverse geocoding). */
function wgs84ToGcj02(latitude, longitude) {
  const a = 6378245.0;
  const ee = 0.00669342162296594323;
  const outOfChina =
    longitude < 72.004 || longitude > 137.8347 || latitude < 0.8293 || latitude > 55.8271;
  if (outOfChina) return { latitude, longitude };
  const transformLat = (x, y) => {
    let ret =
      -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
    ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0;
    ret += ((20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin((y / 3.0) * Math.PI)) * 2.0) / 3.0;
    ret += ((160.0 * Math.sin((y / 12.0) * Math.PI) + 320 * Math.sin((y * Math.PI) / 30.0)) * 2.0) / 3.0;
    return ret;
  };
  const transformLng = (x, y) => {
    let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
    ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0;
    ret += ((20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin((x / 3.0) * Math.PI)) * 2.0) / 3.0;
    ret += ((150.0 * Math.sin((x / 12.0) * Math.PI) + 300.0 * Math.sin((x / 30.0) * Math.PI)) * 2.0) / 3.0;
    return ret;
  };
  let dLat = transformLat(longitude - 105.0, latitude - 35.0);
  let dLng = transformLng(longitude - 105.0, latitude - 35.0);
  const radLat = (latitude / 180.0) * Math.PI;
  let magic = Math.sin(radLat);
  magic = 1 - ee * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((a * (1 - ee)) / (magic * sqrtMagic)) * Math.PI);
  dLng = (dLng * 180.0) / ((a / sqrtMagic) * Math.cos(radLat) * Math.PI);
  return { latitude: latitude + dLat, longitude: longitude + dLng };
}

function cleanPart(value) {
  if (Array.isArray(value)) {
    return cleanPart(value.filter(Boolean).join(' '));
  }
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function isChinaCountry(value) {
  return /^(?:中华人民共和国|中国|China|People['’]s Republic of China)$/i.test(cleanPart(value));
}

function cleanFormattedAddress(value) {
  return cleanPart(value).replace(/^(?:中华人民共和国|中国)\s*/, '');
}

function compactLocation(parts) {
  const location = {
    country: cleanPart(parts.country),
    province: cleanPart(parts.province),
    city: cleanPart(parts.city),
    district: cleanPart(parts.district),
    township: cleanPart(parts.township),
    road: cleanPart(parts.road),
    street: cleanPart(parts.street),
    formatted: cleanFormattedAddress(parts.formatted),
  };
  return location;
}

function distinctParts(parts) {
  const result = [];
  let previous = '';
  for (const raw of parts) {
    const value = cleanPart(raw);
    if (!value || value === '市辖区' || value === previous) continue;
    previous = value;
    result.push(value);
  }
  return result;
}

function joinPlaceParts(parts, separatorId = 'space') {
  const values = distinctParts(parts);
  if (!values.length) return '';
  const separator =
    GPS_SEPARATORS.find((entry) => entry.id === separatorId)?.value ?? ' ';
  return values.join(separator);
}

function countryParts(location, showCountry) {
  if (!showCountry || !location) return [];
  const country = cleanPart(location.country);
  if (!country) return [];
  return [isChinaCountry(country) ? '中国' : country];
}

function coarseParts(location, levels, showCountry) {
  if (!location) return [];
  const selected = new Set(Array.isArray(levels) ? levels : []);
  const parts = [];
  if (showCountry) parts.push(...countryParts(location, true));
  if (selected.has('province')) parts.push(location.province);
  if (selected.has('city')) parts.push(location.city);
  if (selected.has('district')) parts.push(location.district);
  if (selected.has('street')) {
    parts.push(location.township || location.road || location.street);
  }
  return distinctParts(parts);
}

function detailedParts(location, showCountry) {
  if (!location) return [];
  const parts = distinctParts([
    ...countryParts(location, showCountry),
    location.province,
    location.city,
    location.district,
    location.street,
  ]);
  if (parts.length) return parts;
  return location.formatted ? [location.formatted] : [];
}

export function formatGpsLocation(
  location,
  displayMode,
  levels = [],
  separatorId = 'space',
  showCountry = false,
) {
  if (!location) return '';
  if (displayMode === 'detailed') {
    return joinPlaceParts(detailedParts(location, showCountry), separatorId) || '';
  }
  return joinPlaceParts(coarseParts(location, levels, showCountry), separatorId) || '';
}

export function gpsLocationForMode(meta, settings) {
  const cached = getCachedLocation(meta, settings);
  if (!cached) return '';
  return formatGpsLocation(
    cached,
    settings.displayMode,
    settings.levels,
    settings.separator,
    settings.showCountry,
  );
}

function cacheFor(meta) {
  if (!meta || typeof meta !== 'object') return null;
  let map = locationCache.get(meta);
  if (!map) {
    map = new Map();
    locationCache.set(meta, map);
  }
  return map;
}

function cacheKey(settings, coordinates) {
  return [
    settings.provider,
    apiKeyEpoch,
    coordinates.latitude.toFixed(6),
    coordinates.longitude.toFixed(6),
  ].join('|');
}

function getCacheEntry(meta, settings) {
  const coordinates = getGpsCoordinates(meta);
  if (!coordinates) return null;
  const map = cacheFor(meta);
  if (!map) return null;
  return map.get(cacheKey(settings, coordinates)) || null;
}

function getCachedLocation(meta, settings) {
  const entry = getCacheEntry(meta, settings);
  return entry?.status === 'ready' ? entry.location : null;
}

export function gpsFieldValue(meta, config) {
  const settings = normalizeGpsSettings(config?.gps);
  if (settings.displayMode === 'coordinates') return formatGpsCoordinates(meta);
  if (!getGpsCoordinates(meta)) return GPS_UNKNOWN_ADDRESS;
  const cached = getCachedLocation(meta, settings);
  if (cached) {
    const value = formatGpsLocation(
      cached,
      settings.displayMode,
      settings.levels,
      settings.separator,
      settings.showCountry,
    );
    if (value) return value;
  }
  // Kick off a lookup when the field is painted; the render pipeline also
  // awaits this function before exporting so the final text is deterministic.
  void ensureGpsLocation(meta, config);
  return GPS_UNKNOWN_ADDRESS;
}

export async function ensureGpsLocation(meta, config) {
  const settings = normalizeGpsSettings(config?.gps);
  if (settings.displayMode === 'coordinates') return null;
  if (settings.displayMode === 'coarse' && !settings.levels.length && !settings.showCountry) {
    return null;
  }
  const coordinates = getGpsCoordinates(meta);
  if (!coordinates) return null;
  const provider = providerByIdInternal(settings.provider);
  if (!provider) return null;
  const apiKey = getGpsApiKey(provider.id);
  if (provider.requiresKey && !apiKey) return null;
  const map = cacheFor(meta);
  if (!map) return null;
  const key = cacheKey(settings, coordinates);
  const existing = map.get(key);
  if (existing?.status === 'ready') return existing.location;
  if (existing?.status === 'loading') return existing.promise;
  if (existing?.status === 'error' && Date.now() < existing.retryAt) return null;
  const promise = reverseGeocode(provider, apiKey, coordinates)
    .then((location) => {
      map.set(key, { status: 'ready', location });
      notifyLocationChange(meta);
      return location;
    })
    .catch((error) => {
      map.set(key, {
        status: 'error',
        retryAt: Date.now() + ERROR_RETRY_MS,
        error: shortErrorText(typeof error === 'string' ? error : error?.message) || '未知错误',
      });
      notifyLocationChange(meta);
      return null;
    });
  map.set(key, { status: 'loading', promise });
  return promise;
}

export function gpsFieldStatus(meta, config) {
  const settings = normalizeGpsSettings(config?.gps);
  if (settings.displayMode === 'coordinates') return 'coordinates';
  if (!getGpsCoordinates(meta)) return 'no-gps';
  const provider = providerByIdInternal(settings.provider);
  if (provider?.requiresKey && !getGpsApiKey(provider.id)) return 'no-key';
  const entry = getCacheEntry(meta, settings);
  if (entry?.status === 'loading') return 'loading';
  if (entry?.status === 'error') return 'error';
  return entry?.status === 'ready' ? 'ready' : 'idle';
}

function timeoutSignal() {
  if (typeof AbortController !== 'function') return { controller: null, signal: undefined };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  return {
    controller,
    signal: controller.signal,
    clear: () => clearTimeout(timer),
  };
}

async function fetchJson(url) {
  const timeout = timeoutSignal();
  try {
    let response;
    try {
      response = await fetch(url, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: timeout.signal,
      });
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error('地图接口请求超时');
      if (error instanceof TypeError) throw new Error('地图接口网络请求失败');
      throw error;
    }
    const text = await response.text();
    let payload = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }
    if (!response.ok) {
      const detail = payloadErrorText(payload);
      throw new Error(
        detail
          ? `地图接口请求失败：${shortErrorText(detail)}`
          : `地图接口请求失败（HTTP ${response.status}）`,
      );
    }
    if (payload === null) throw new Error('地图接口返回内容无法解析');
    return payload;
  } finally {
    timeout.clear?.();
  }
}

function jsonpRequest(url, callbackParam = 'callback') {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('当前环境不支持 JSONP'));
      return;
    }
    const callbackName = `__versomarkGps${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const script = document.createElement('script');
    let settled = false;
    const cleanup = () => {
      clearTimeout(timer);
      script.remove();
      try {
        delete window[callbackName];
      } catch {
        window[callbackName] = undefined;
      }
    };
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn(value);
    };
    window[callbackName] = (data) => {
      // AMap returns JSONP through the callback; Baidu/Tencent only wrap when
      // their output parameter permits it, so keep the payload as-is as well.
      finish(resolve, data);
    };
    script.onerror = () => finish(reject, new Error('地图接口请求失败'));
    const separator = url.includes('?') ? '&' : '?';
    script.src = `${url}${separator}${callbackParam}=${callbackName}`;
    script.async = true;
    const timer = setTimeout(
      () => finish(reject, new Error('地图接口超时')),
      REQUEST_TIMEOUT_MS,
    );
    document.head.appendChild(script);
  });
}

function parseBaidu(payload) {
  if (!payload || Number(payload.status) !== 0) {
    const detail = [
      shortErrorText(payload?.message || payload?.msg),
      shortErrorText(payload?.code),
    ]
      .filter(Boolean)
      .join(' ');
    const status = shortErrorText(payload?.status);
    throw providerFailure(
      '百度地图',
      detail || (status ? `请求失败（状态 ${status}）` : ''),
    );
  }
  const result = payload.result || {};
  const component = result.address_component || {};
  return compactLocation({
    country: component.country,
    province: component.province,
    city: component.city || component.province,
    district: component.district,
    township: component.town,
    road: component.street,
    street: [component.street, component.street_number].filter(Boolean).join(' '),
    formatted: result.formatted_address,
  });
}

function parseAmap(payload) {
  if (!payload || String(payload.status) !== '1') {
    const detail = [shortErrorText(payload?.info), shortErrorText(payload?.infocode)]
      .filter(Boolean)
      .join(' ');
    const status = shortErrorText(payload?.status);
    throw providerFailure(
      '高德地图',
      detail || (status ? `请求失败（状态 ${status}）` : ''),
    );
  }
  const regeocode = payload.regeocode || {};
  const component = regeocode.addressComponent || {};
  const street = component.streetNumber || {};
  return compactLocation({
    country: component.country,
    province: component.province,
    city: Array.isArray(component.city) ? component.province : component.city || component.province,
    district: component.district,
    township: component.township,
    road: street.street,
    street: [component.township, street.street, street.number].filter(Boolean).join(' '),
    formatted: regeocode.formatted_address,
  });
}

function parseTencent(payload) {
  if (!payload || Number(payload.status) !== 0) {
    const detail = [
      shortErrorText(payload?.message || payload?.msg),
      shortErrorText(payload?.code),
    ]
      .filter(Boolean)
      .join(' ');
    const status = shortErrorText(payload?.status);
    throw providerFailure(
      '腾讯位置服务',
      detail || (status ? `请求失败（状态 ${status}）` : ''),
    );
  }
  const result = payload.result || {};
  const component = result.address_component || {};
  const reference = result.address_reference || {};
  const area = reference.area || {};
  const street = reference.street || {};
  const township = reference.town?.title || component.township || component.town;
  return compactLocation({
    country: component.nation,
    province: component.province,
    city: component.city || component.province,
    district: component.district,
    township,
    road: component.street || street.title,
    street: [component.street, component.street_number, street.title, street.number].filter(Boolean).join(' '),
    formatted: result.address,
  });
}

function parseMapbox(payload) {
  const feature = payload?.features?.[0];
  if (!feature) {
    throw providerFailure('Mapbox', payloadErrorText(payload) || '未找到该坐标的地址');
  }
  const context = Array.isArray(feature.context) ? feature.context : [];
  const byType = (prefix) => {
    const entry = context.find((item) => String(item.id || '').startsWith(`${prefix}.`));
    return entry?.text || '';
  };
  const featureType = String(feature.place_type?.[0] || '');
  const city = byType('place') || (featureType === 'place' ? feature.text : '');
  const district =
    byType('district') ||
    byType('locality') ||
    (featureType === 'district' || featureType === 'locality' ? feature.text : '');
  const neighborhood = byType('neighborhood') || byType('block');
  const street =
    featureType === 'address'
      ? [feature.text, feature.address].filter(Boolean).join(' ')
      : neighborhood;
  return compactLocation({
    country: byType('country'),
    province: byType('region'),
    city,
    district,
    township: neighborhood,
    road: featureType === 'address' ? feature.text : '',
    street,
    formatted: feature.place_name || feature.text,
  });
}

function parseOpenCage(payload) {
  const statusCode = Number(payload?.status?.code);
  if (Number.isFinite(statusCode) && statusCode !== 200) {
    throw providerFailure(
      'OpenCage',
      payload?.status?.message || `请求失败（状态 ${shortErrorText(statusCode)}）`,
    );
  }
  const result = payload?.results?.[0];
  if (!result) throw providerFailure('OpenCage', '未找到该坐标的地址');
  const component = result.components || {};
  return compactLocation({
    country: component.country,
    province: component.state || component.province,
    city: component.city || component.town || component.village,
    district:
      component.city_district ||
      component.district ||
      component.county ||
      component.suburb,
    township:
      component.suburb ||
      component.neighbourhood ||
      component.quarter,
    road: component.road,
    street: [component.road, component.house_number, component.suburb].filter(Boolean).join(' '),
    formatted: result.formatted,
  });
}

function parseBigDataCloud(payload) {
  const errorText = payloadErrorText(payload);
  if (errorText) throw providerFailure('BigDataCloud', errorText);
  if (!payload || (!payload.city && !payload.locality && !payload.principalSubdivision)) {
    throw providerFailure('BigDataCloud', '未找到该坐标的地址');
  }
  const administrative = Array.isArray(payload.localityInfo?.administrative)
    ? payload.localityInfo.administrative
    : [];
  const streetEntry = administrative
    .filter((entry) => Number(entry.adminLevel) >= 8)
    .sort((a, b) => Number(b.adminLevel) - Number(a.adminLevel))[0];
  return compactLocation({
    country: payload.countryName,
    province: payload.principalSubdivision,
    city: payload.city || payload.principalSubdivision,
    district: payload.locality,
    township: streetEntry?.name || '',
    street: streetEntry?.name || '',
  });
}

function parseNominatim(payload) {
  if (payload?.error) throw providerFailure('OpenStreetMap Nominatim', payload.error);
  const address = payload?.address;
  if (!address) throw providerFailure('OpenStreetMap Nominatim', '未找到该坐标的地址');
  return compactLocation({
    country: address.country,
    province: address.state || address.province,
    city: address.city || address.town || address.village || address.municipality,
    district: address.city_district || address.district || address.county || address.suburb,
    township: address.suburb || address.neighbourhood || address.quarter,
    road: address.road,
    street: [address.road, address.house_number].filter(Boolean).join(' '),
    formatted: payload.display_name,
  });
}

async function reverseGeocode(provider, apiKey, coordinates) {
  let url = '';
  let payload = null;
  if (provider.id === 'bigdatacloud') {
    url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${coordinates.latitude}&longitude=${coordinates.longitude}&localityLanguage=zh-Hans`;
    payload = await fetchJson(url);
    return parseBigDataCloud(payload);
  }
  if (provider.id === 'amap') {
    const point = wgs84ToGcj02(coordinates.latitude, coordinates.longitude);
    url = `https://restapi.amap.com/v3/geocode/regeo?key=${encodeURIComponent(apiKey)}&location=${point.longitude.toFixed(6)},${point.latitude.toFixed(6)}&extensions=base&output=JSON`;
    payload = await jsonpRequest(url);
    return parseAmap(payload);
  }
  if (provider.id === 'baidu') {
    url = `https://api.map.baidu.com/reverse_geocoding/v3/?ak=${encodeURIComponent(apiKey)}&output=json&coordtype=wgs84ll&location=${coordinates.latitude.toFixed(6)},${coordinates.longitude.toFixed(6)}`;
    payload = await jsonpRequest(url, 'callback');
    return parseBaidu(payload);
  }
  if (provider.id === 'tencent') {
    const point = wgs84ToGcj02(coordinates.latitude, coordinates.longitude);
    url = `https://apis.map.qq.com/ws/geocoder/v1/?location=${point.latitude.toFixed(6)},${point.longitude.toFixed(6)}&key=${encodeURIComponent(apiKey)}&output=jsonp`;
    payload = await jsonpRequest(url);
    return parseTencent(payload);
  }
  if (provider.id === 'mapbox') {
    url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${coordinates.longitude},${coordinates.latitude}.json?access_token=${encodeURIComponent(apiKey)}&language=zh-Hans&types=address,place,region,district,locality`;
    payload = await fetchJson(url);
    return parseMapbox(payload);
  }
  if (provider.id === 'opencage') {
    url = `https://api.opencagedata.com/geocode/v1/json?q=${coordinates.latitude}+${coordinates.longitude}&key=${encodeURIComponent(apiKey)}&language=zh-CN&no_annotations=1&limit=1`;
    payload = await fetchJson(url);
    return parseOpenCage(payload);
  }
  if (provider.id === 'nominatim') {
    url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coordinates.latitude}&lon=${coordinates.longitude}&accept-language=zh-CN&zoom=18`;
    payload = await fetchJson(url);
    return parseNominatim(payload);
  }
  throw new Error('未知的地图接口');
}

/** Exposed for the field-settings modal to render status text. */
export function gpsModalStatusText(meta, config) {
  const settings = normalizeGpsSettings(config?.gps);
  if (settings.displayMode === 'coordinates') return '当前按照片 GPS 显示经纬度坐标。';
  if (settings.displayMode === 'coarse' && !settings.levels.length && !settings.showCountry) {
    return '未勾选国家或显示层级，将显示“未知地址”。';
  }
  const provider = providerByIdInternal(settings.provider);
  if (provider?.requiresKey && !getGpsApiKey(provider.id)) {
    return '未设置 API KEY，将显示“未知地址”。';
  }
  if (!getGpsCoordinates(meta)) return '当前素材没有 GPS 坐标，将显示“未知地址”。';
  const status = gpsFieldStatus(meta, config);
  if (status === 'loading') return '正在解析地址…';
  if (status === 'error') {
    const detail = shortErrorText(getCacheEntry(meta, settings)?.error);
    return detail ? `地址解析失败：${detail}` : '地址解析失败，将显示“未知地址”。';
  }
  if (status === 'ready') return `当前地址：${gpsFieldValue(meta, config)}`;
  return `使用 ${provider?.name || '地图接口'} 解析地址。`;
}
