import { ProductSizeMeasurement } from '../types';

export type MeasurementFieldKey = Exclude<keyof ProductSizeMeasurement, 'size'>;

export interface SizeChartColumn {
  key: MeasurementFieldKey;
  label: string;
}

const MEASUREMENT_COLUMN_DEFS: SizeChartColumn[] = [
  { key: 'chestCm', label: 'Chest' },
  { key: 'shoulderCm', label: 'Shoulder' },
  { key: 'lengthCm', label: 'Length' },
  { key: 'sleeveCm', label: 'Sleeve' },
  { key: 'waistCm', label: 'Waist' },
  { key: 'inseamCm', label: 'Inseam' },
  { key: 'thighCm', label: 'Thigh' },
  { key: 'hemOpeningCm', label: 'Hem' },
  { key: 'footLengthCm', label: 'Foot Length' },
  { key: 'soleHeightCm', label: 'Sole' },
  { key: 'widthCm', label: 'Width' },
  { key: 'heightCm', label: 'Height' },
  { key: 'depthCm', label: 'Depth' },
  { key: 'strapDropCm', label: 'Strap Drop' },
  { key: 'circumferenceCm', label: 'Circumference' },
];

export function getActiveSizeChartColumns(
  rows?: ProductSizeMeasurement[]
): SizeChartColumn[] {
  if (!rows || rows.length === 0) return [];
  return MEASUREMENT_COLUMN_DEFS.filter((col) =>
    rows.some((row) => typeof row[col.key] === 'number' && Number.isFinite(row[col.key]))
  );
}

export function formatMeasurementCm(value?: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return `${Number.isInteger(value) ? value : value.toFixed(1)} cm`;
}
