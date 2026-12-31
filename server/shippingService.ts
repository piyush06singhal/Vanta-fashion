import { cleanEnv } from './env';
import { kvDelete, kvGetJson, kvSetJson } from './kvStore';

export type ShippingProviderId = 'shiprocket' | 'delhivery' | 'bluedart';

export interface ShippingConfigStatus {
  configured: boolean;
  providers: {
    shiprocket: {
      configured: boolean;
      pickupLocation: string;
      supportsShipmentCreation: true;
      supportsLiveTracking: true;
    };
    delhivery: {
      configured: boolean;
      supportsShipmentCreation: false;
      supportsLiveTracking: true;
    };
    bluedart: {
      configured: boolean;
      supportsShipmentCreation: false;
      supportsLiveTracking: true;
    };
  };
}

export interface ShippingTrackingEvent {
  timestamp: string;
  location: string;
  status: string;
  activity: string;
}

export interface ShippingTrackingResult {
  provider: ShippingProviderId;
  trackingNumber: string;
  currentStatus: string;
  courierName: string;
  expectedDelivery?: string;
  trackingUrl?: string;
  events: ShippingTrackingEvent[];
  fetchedAt: string;
}

export interface CreateShipmentItemInput {
  sku: string;
  name: string;
  units: number;
  sellingPriceInr: number;
}

export interface CreateShipmentInput {
  orderRef: string;
  orderDateIso?: string;
  customerName: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  paymentMethod: 'upi' | 'card' | 'cod';
  subtotalInr: number;
  lengthCm?: number;
  breadthCm?: number;
  heightCm?: number;
  weightKg?: number;
  items: CreateShipmentItemInput[];
}

export interface CreateShipmentResult {
  provider: 'shiprocket';
  shiprocketOrderId: string;
  shipmentId: string;
  awbCode?: string;
  courierName?: string;
  trackingUrl?: string;
  status: string;
  awbAssigned: boolean;
  note?: string;
}

export class ShippingServiceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'SHIPPING_ERROR') {
    super(message);
    this.name = 'ShippingServiceError';
    this.status = status;
    this.code = code;
  }
}

const SHIPROCKET_BASE = 'https://apiv2.shiprocket.in/v1/external';
const DELHIVERY_TRACK_BASE = 'https://track.delhivery.com/api/v1/packages/json/';
const BLUEDART_DEFAULT_TRACK_URL = 'https://apigateway.bluedart.com/in/transportation/tracking/v1/shipment';
const FETCH_TIMEOUT_MS = 12_000;
const TOKEN_TTL_MS = 8 * 24 * 60 * 60_000; // Shiprocket tokens last 10 days; refresh safely at 8 days
const TRACKING_NUM_RE = /^[A-Za-z0-9_-]{4,40}$/;
const POSTAL_RE = /^[0-9A-Za-z\s-]{4,12}$/;

let cachedShiprocketToken: { token: string; expiresAt: number } | null = null;

function isShiprocketConfigured(): boolean {
  return Boolean(
    cleanEnv(process.env.SHIPROCKET_EMAIL) &&
      cleanEnv(process.env.SHIPROCKET_PASSWORD)
  );
}

function isDelhiveryConfigured(): boolean {
  return Boolean(cleanEnv(process.env.DELHIVERY_API_TOKEN));
}

function isBlueDartConfigured(): boolean {
  return Boolean(
    cleanEnv(process.env.BLUEDART_API_KEY) &&
      cleanEnv(process.env.BLUEDART_LICENCE_KEY)
  );
}

function getSafeBlueDartUrl(): string {
  const override = cleanEnv(process.env.BLUEDART_API_URL);
  if (!override) return BLUEDART_DEFAULT_TRACK_URL;
  try {
    const parsed = new URL(override);
    const host = parsed.hostname.toLowerCase();
    if (
      parsed.protocol === 'https:' &&
      (host === 'bluedart.com' || host.endsWith('.bluedart.com'))
    ) {
      return parsed.toString();
    }
  } catch {
    // fall back to default official endpoint
  }
  return BLUEDART_DEFAULT_TRACK_URL;
}

export function isShippingConfigured(): boolean {
  return isShiprocketConfigured() || isDelhiveryConfigured() || isBlueDartConfigured();
}

export function getShippingStatus(): ShippingConfigStatus {
  const sr = isShiprocketConfigured();
  const dl = isDelhiveryConfigured();
  const bd = isBlueDartConfigured();
  return {
    configured: sr || dl || bd,
    providers: {
      shiprocket: {
        configured: sr,
        pickupLocation: cleanEnv(process.env.SHIPROCKET_PICKUP_LOCATION) || 'Primary',
        supportsShipmentCreation: true,
        supportsLiveTracking: true,
      },
      delhivery: {
        configured: dl,
        supportsShipmentCreation: false,
        supportsLiveTracking: true,
      },
      bluedart: {
        configured: bd,
        supportsShipmentCreation: false,
        supportsLiveTracking: true,
      },
    },
  };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ShippingServiceError(
        'Courier API request timed out. Please retry shortly.',
        504,
        'SHIPPING_TIMEOUT'
      );
    }
    throw new ShippingServiceError(
      'Unable to reach courier API right now.',
      502,
      'SHIPPING_UPSTREAM_ERROR'
    );
  } finally {
    clearTimeout(timer);
  }
}

async function getShiprocketToken(forceRefresh = false): Promise<string> {
  if (!isShiprocketConfigured()) {
    throw new ShippingServiceError(
      'Shiprocket credentials (SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD) are not configured on the server.',
      503,
      'SHIPPING_UNCONFIGURED'
    );
  }
  if (!forceRefresh && cachedShiprocketToken && Date.now() < cachedShiprocketToken.expiresAt) {
    return cachedShiprocketToken.token;
  }
  if (!forceRefresh) {
    const shared = await kvGetJson<{ token?: string; expiresAt?: number }>('shipping:shiprocket:token');
    if (shared?.token && shared.expiresAt && Date.now() < shared.expiresAt) {
      cachedShiprocketToken = { token: shared.token, expiresAt: shared.expiresAt };
      return shared.token;
    }
  }
  const resp = await fetchWithTimeout(`${SHIPROCKET_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: cleanEnv(process.env.SHIPROCKET_EMAIL),
      password: cleanEnv(process.env.SHIPROCKET_PASSWORD),
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as { token?: string; message?: string };
  if (!resp.ok || !data.token) {
    throw new ShippingServiceError(
      data.message || `Shiprocket authentication failed (HTTP ${resp.status}).`,
      502,
      'SHIPPING_AUTH_FAILED'
    );
  }
  cachedShiprocketToken = {
    token: data.token,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  };
  await kvSetJson('shipping:shiprocket:token', cachedShiprocketToken, Math.floor(TOKEN_TTL_MS / 1000));
  return data.token;
}

async function shiprocketRequest<T>(
  endpoint: string,
  init: RequestInit,
  allowRetryAuth = true
): Promise<T> {
  const token = await getShiprocketToken();
  const resp = await fetchWithTimeout(`${SHIPROCKET_BASE}${endpoint}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
  });
  if (resp.status === 401 && allowRetryAuth) {
    cachedShiprocketToken = null;
    await kvDelete('shipping:shiprocket:token');
    return shiprocketRequest<T>(endpoint, init, false);
  }
  const data = (await resp.json().catch(() => ({}))) as T & {
    message?: string;
    errors?: Record<string, string[]>;
  };
  if (!resp.ok) {
    const firstErr =
      data && typeof data === 'object' && 'errors' in data && data.errors
        ? Object.values(data.errors).flat()[0]
        : undefined;
    throw new ShippingServiceError(
      firstErr ||
        (data && typeof data === 'object' && 'message' in data && data.message
          ? String(data.message)
          : `Shiprocket API error (HTTP ${resp.status}).`),
      502,
      'SHIPPING_UPSTREAM_ERROR'
    );
  }
  return data;
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: 'Customer', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

function validateCreateShipmentInput(input: CreateShipmentInput): void {
  if (!input.orderRef || input.orderRef.trim().length < 3 || input.orderRef.length > 64) {
    throw new ShippingServiceError('Valid orderRef is required.', 400, 'SHIPPING_VALIDATION_ERROR');
  }
  if (!input.customerName?.trim() || !input.addressLine1?.trim() || !input.city?.trim() || !input.state?.trim()) {
    throw new ShippingServiceError(
      'Customer name and full shipping address (line 1, city, state) are required.',
      400,
      'SHIPPING_VALIDATION_ERROR'
    );
  }
  if (!POSTAL_RE.test(input.postalCode?.trim() || '')) {
    throw new ShippingServiceError('Valid postal/PIN code is required.', 400, 'SHIPPING_VALIDATION_ERROR');
  }
  if (normalizePhone(input.phone || '').length < 10) {
    throw new ShippingServiceError(
      'A 10-digit recipient phone number is required by courier aggregators.',
      400,
      'SHIPPING_VALIDATION_ERROR'
    );
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new ShippingServiceError('Order must include at least one item.', 400, 'SHIPPING_VALIDATION_ERROR');
  }
  if (typeof input.subtotalInr !== 'number' || !Number.isFinite(input.subtotalInr) || input.subtotalInr <= 0) {
    throw new ShippingServiceError('Order subtotal must be a positive INR amount.', 400, 'SHIPPING_VALIDATION_ERROR');
  }
}

export async function createShiprocketShipment(
  input: CreateShipmentInput
): Promise<CreateShipmentResult> {
  if (!isShiprocketConfigured()) {
    throw new ShippingServiceError(
      'Shiprocket is not configured. Set SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD, and SHIPROCKET_PICKUP_LOCATION in server secrets.',
      503,
      'SHIPPING_UNCONFIGURED'
    );
  }
  validateCreateShipmentInput(input);

  const { firstName, lastName } = splitName(input.customerName);
  const pickupLocation = cleanEnv(process.env.SHIPROCKET_PICKUP_LOCATION) || 'Primary';
  const orderDate = (input.orderDateIso ? new Date(input.orderDateIso) : new Date())
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ');

  const payload = {
    order_id: input.orderRef.trim().slice(0, 50),
    order_date: orderDate,
    pickup_location: pickupLocation,
    billing_customer_name: firstName.slice(0, 60),
    billing_last_name: lastName.slice(0, 60),
    billing_address: input.addressLine1.trim().slice(0, 180),
    billing_address_2: (input.addressLine2 ?? '').trim().slice(0, 180),
    billing_city: input.city.trim().slice(0, 60),
    billing_pincode: input.postalCode.trim().slice(0, 12),
    billing_state: input.state.trim().slice(0, 60),
    billing_country: (input.country ?? 'India').trim().slice(0, 40) || 'India',
    billing_email: input.email.trim().slice(0, 120),
    billing_phone: normalizePhone(input.phone),
    shipping_is_billing: true,
    order_items: input.items.slice(0, 50).map((item) => ({
      name: item.name.trim().slice(0, 120),
      sku: item.sku.trim().slice(0, 50),
      units: Math.max(1, Math.round(item.units)),
      selling_price: Math.max(1, Number(item.sellingPriceInr)),
    })),
    payment_method: input.paymentMethod === 'cod' ? 'COD' : 'Prepaid',
    sub_total: Math.max(1, Number(input.subtotalInr)),
    length: Math.max(5, Math.min(200, Number(input.lengthCm || 35))),
    breadth: Math.max(5, Math.min(200, Number(input.breadthCm || 28))),
    height: Math.max(2, Math.min(200, Number(input.heightCm || 8))),
    weight: Math.max(0.1, Math.min(50, Number(input.weightKg || 0.8))),
  };

  const created = await shiprocketRequest<{
    order_id?: number | string;
    shipment_id?: number | string;
    status?: string;
    awb_code?: string;
    courier_name?: string;
  }>('/orders/create/adhoc', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  const shiprocketOrderId = created.order_id ? String(created.order_id) : '';
  const shipmentId = created.shipment_id ? String(created.shipment_id) : '';
  if (!shiprocketOrderId && !shipmentId) {
    throw new ShippingServiceError(
      'Shiprocket did not return an order or shipment ID.',
      502,
      'SHIPPING_UPSTREAM_ERROR'
    );
  }

  let awbCode = created.awb_code?.trim() || undefined;
  let courierName = created.courier_name?.trim() || undefined;
  let awbAssigned = Boolean(awbCode);
  let note: string | undefined;

  if (!awbCode && shipmentId) {
    try {
      const awbResp = await shiprocketRequest<{
        awb_assign_status?: number;
        response?: {
          data?: {
            awb_code?: string;
            courier_name?: string;
          };
        };
      }>('/courier/assign/awb', {
        method: 'POST',
        body: JSON.stringify({ shipment_id: shipmentId }),
      });
      const assignedAwb = awbResp?.response?.data?.awb_code?.trim();
      const assignedCourier = awbResp?.response?.data?.courier_name?.trim();
      if (assignedAwb) {
        awbCode = assignedAwb;
        courierName = assignedCourier || courierName;
        awbAssigned = true;
      } else {
        note = 'Shipment created in Shiprocket; assign a courier/AWB from your Shiprocket dashboard.';
      }
    } catch {
      note = 'Shipment created in Shiprocket, but automatic AWB assignment was rejected by courier rules. Assign AWB in Shiprocket.';
    }
  }

  return {
    provider: 'shiprocket',
    shiprocketOrderId,
    shipmentId,
    awbCode,
    courierName,
    trackingUrl: awbCode ? `https://shiprocket.co/tracking/${encodeURIComponent(awbCode)}` : undefined,
    status: created.status ? String(created.status) : awbAssigned ? 'AWB_ASSIGNED' : 'NEW',
    awbAssigned,
    note,
  };
}

export function inferShippingProvider(carrier?: string): ShippingProviderId | null {
  const c = (carrier ?? '').trim().toLowerCase();
  if (!c) return null;
  if (c.includes('delhivery')) return 'delhivery';
  if (c.includes('blue dart') || c.includes('bluedart')) return 'bluedart';
  if (c.includes('shiprocket')) return 'shiprocket';
  return null;
}

export async function trackShipment(params: {
  trackingNumber: string;
  provider?: ShippingProviderId;
  carrier?: string;
}): Promise<ShippingTrackingResult> {
  const trackingNumber = params.trackingNumber.trim();
  if (!TRACKING_NUM_RE.test(trackingNumber)) {
    throw new ShippingServiceError(
      'Tracking number must be 4–40 alphanumeric characters (hyphens and underscores allowed).',
      400,
      'SHIPPING_VALIDATION_ERROR'
    );
  }

  const inferred = params.provider ?? inferShippingProvider(params.carrier);
  const candidateOrder: ShippingProviderId[] = inferred
    ? [inferred]
    : ['shiprocket', 'delhivery', 'bluedart'];

  const provider = candidateOrder.find((p) => {
    if (p === 'shiprocket') return isShiprocketConfigured();
    if (p === 'delhivery') return isDelhiveryConfigured();
    return isBlueDartConfigured();
  });

  if (!provider) {
    throw new ShippingServiceError(
      inferred
        ? `${inferred} live tracking API credentials are not configured on the server.`
        : 'No live courier tracking API is configured on the server (Shiprocket, Delhivery, or Blue Dart).',
      503,
      'SHIPPING_UNCONFIGURED'
    );
  }

  if (provider === 'shiprocket') {
    const data = await shiprocketRequest<{
      tracking_data?: {
        track_status?: number;
        shipment_status?: number;
        shipment_track?: Array<{
          current_status?: string;
          courier_name?: string;
          edd?: string;
        }>;
        shipment_track_activities?: Array<{
          date?: string;
          location?: string;
          status?: string;
          activity?: string;
        }>;
        track_url?: string;
      };
    }>(`/courier/track/awb/${encodeURIComponent(trackingNumber)}`, { method: 'GET' });

    const td = data.tracking_data;
    const summary = td?.shipment_track?.[0];
    const events: ShippingTrackingEvent[] = (td?.shipment_track_activities ?? []).map((ev) => ({
      timestamp: String(ev.date ?? ''),
      location: String(ev.location ?? ''),
      status: String(ev.status ?? ''),
      activity: String(ev.activity ?? ev.status ?? ''),
    }));
    return {
      provider: 'shiprocket',
      trackingNumber,
      currentStatus: String(summary?.current_status || events[0]?.status || 'No scans reported yet'),
      courierName: String(summary?.courier_name || params.carrier || 'Shiprocket'),
      expectedDelivery: summary?.edd ? String(summary.edd) : undefined,
      trackingUrl:
        td?.track_url && td.track_url.startsWith('https://')
          ? td.track_url
          : `https://shiprocket.co/tracking/${encodeURIComponent(trackingNumber)}`,
      events,
      fetchedAt: new Date().toISOString(),
    };
  }

  if (provider === 'delhivery') {
    const url = `${DELHIVERY_TRACK_BASE}?waybill=${encodeURIComponent(trackingNumber)}`;
    const resp = await fetchWithTimeout(url, {
      method: 'GET',
      headers: {
        Authorization: `Token ${cleanEnv(process.env.DELHIVERY_API_TOKEN)}`,
      },
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ShipmentData?: Array<{
        Shipment?: {
          Status?: { Status?: string; StatusLocation?: string; StatusDateTime?: string };
          ExpectedDeliveryDate?: string;
          Scans?: Array<{
            ScanDetail?: {
              ScanDateTime?: string;
              ScannedLocation?: string;
              Scan?: string;
              Instructions?: string;
            };
          }>;
        };
      }>;
      Error?: string;
    };
    if (!resp.ok) {
      throw new ShippingServiceError(
        data.Error || `Delhivery tracking API returned HTTP ${resp.status}.`,
        502,
        'SHIPPING_UPSTREAM_ERROR'
      );
    }
    const shipment = data.ShipmentData?.[0]?.Shipment;
    if (!shipment) {
      throw new ShippingServiceError(
        'Delhivery did not return a shipment matching this waybill.',
        404,
        'SHIPMENT_NOT_FOUND'
      );
    }
    const events: ShippingTrackingEvent[] = (shipment.Scans ?? []).map((s) => ({
      timestamp: String(s.ScanDetail?.ScanDateTime ?? ''),
      location: String(s.ScanDetail?.ScannedLocation ?? ''),
      status: String(s.ScanDetail?.Scan ?? ''),
      activity: String(s.ScanDetail?.Instructions || s.ScanDetail?.Scan || ''),
    }));
    return {
      provider: 'delhivery',
      trackingNumber,
      currentStatus: String(shipment.Status?.Status || events[0]?.status || 'In Transit'),
      courierName: 'Delhivery',
      expectedDelivery: shipment.ExpectedDeliveryDate ? String(shipment.ExpectedDeliveryDate) : undefined,
      trackingUrl: `https://www.delhivery.com/track/package/${encodeURIComponent(trackingNumber)}`,
      events,
      fetchedAt: new Date().toISOString(),
    };
  }

  // Blue Dart live tracking hook (HTTPS endpoint validated strictly against *.bluedart.com)
  const bdUrl = new URL(getSafeBlueDartUrl());
  bdUrl.searchParams.set('handler', 'tnt');
  bdUrl.searchParams.set('action', 'custawbquery');
  bdUrl.searchParams.set('loginid', cleanEnv(process.env.BLUEDART_LOGIN_ID));
  bdUrl.searchParams.set('lickey', cleanEnv(process.env.BLUEDART_LICENCE_KEY));
  bdUrl.searchParams.set('verno', '1.3');
  bdUrl.searchParams.set('scan', '1');
  bdUrl.searchParams.set('awb', 'awb');
  bdUrl.searchParams.set('numbers', trackingNumber);
  bdUrl.searchParams.set('format', 'json');

  const resp = await fetchWithTimeout(bdUrl.toString(), {
    method: 'GET',
    headers: {
      APIKey: cleanEnv(process.env.BLUEDART_API_KEY),
    },
  });
  const bdData = (await resp.json().catch(() => ({}))) as {
    ShipmentData?: {
      Shipment?: Array<{
        Status?: string;
        ExpectedDeliveryDate?: string;
        Scans?: {
          ScanDetail?: Array<{
            ScanDate?: string;
            ScanTime?: string;
            ScannedLocation?: string;
            Scan?: string;
            ScanType?: string;
          }>;
        };
      }>;
    };
  };
  if (!resp.ok) {
    throw new ShippingServiceError(
      `Blue Dart tracking API returned HTTP ${resp.status}.`,
      502,
      'SHIPPING_UPSTREAM_ERROR'
    );
  }
  const shipment = bdData.ShipmentData?.Shipment?.[0];
  if (!shipment) {
    throw new ShippingServiceError(
      'Blue Dart did not return a shipment matching this AWB.',
      404,
      'SHIPMENT_NOT_FOUND'
    );
  }
  const events: ShippingTrackingEvent[] = (shipment.Scans?.ScanDetail ?? []).map((ev) => ({
    timestamp: [ev.ScanDate, ev.ScanTime].filter(Boolean).join(' '),
    location: String(ev.ScannedLocation ?? ''),
    status: String(ev.ScanType ?? ev.Scan ?? ''),
    activity: String(ev.Scan ?? ''),
  }));
  return {
    provider: 'bluedart',
    trackingNumber,
    currentStatus: String(shipment.Status || events[0]?.status || 'In Transit'),
    courierName: 'Blue Dart',
    expectedDelivery: shipment.ExpectedDeliveryDate ? String(shipment.ExpectedDeliveryDate) : undefined,
    trackingUrl: 'https://www.bluedart.com/tracking',
    events,
    fetchedAt: new Date().toISOString(),
  };
}
