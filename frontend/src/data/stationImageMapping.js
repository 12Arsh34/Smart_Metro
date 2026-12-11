import { storedDemoImageUrl, storedDemoAnnotatedUrl } from '../services/api';

/**
 * Inventory of existing backend-stored demonstration images in backend/demo_img
 * and their matching annotated previews in backend/demo_output.
 * All image URLs route through authenticated backend endpoints.
 */
export const STORED_IMAGE_CATALOG = [
  {
    imageId: '092b37e87fca525f183b',
    filename: 'image 1.jpeg',
    width: 479,
    height: 640,
    sizeBytes: 56310,
    annotatedAvailable: true,
    label: 'Coach Interior Sample A',
  },
  {
    imageId: '84c6244145571239b3c4',
    filename: 'image 2.jpeg',
    width: 630,
    height: 420,
    sizeBytes: 47636,
    annotatedAvailable: true,
    label: 'Coach Interior Sample B',
  },
  {
    imageId: '81e870cfd8b3a17ec987',
    filename: 'image 3.jpeg',
    width: 600,
    height: 450,
    sizeBytes: 48153,
    annotatedAvailable: true,
    label: 'Coach Interior Sample C',
  },
];

const STATION_IMAGE_ORDER = [
  'Ghatkopar',
  'Jagruti Nagar',
  'Asalpha',
  'Saki Naka',
  'Marol Naka',
  'Airport Road',
  'Chakala (JB Nagar)',
  'Western Express Highway (WEH)',
  'Andheri',
  'Azad Nagar',
  'D.N. Nagar',
  'Versova',
];

export const STATION_IMAGE_MAPPING = Object.fromEntries(
  STATION_IMAGE_ORDER.map((stationName, index) => {
    const asset = STORED_IMAGE_CATALOG[index % STORED_IMAGE_CATALOG.length];
    return [
      stationName,
      {
        ...asset,
        stationName,
        isReusedAsset: true,
        reuseNote: 'Reused demonstration asset from backend image store',
        originalUrl: storedDemoImageUrl(asset.imageId),
        annotatedUrl: asset.annotatedAvailable ? storedDemoAnnotatedUrl(asset.imageId) : null,
      },
    ];
  })
);

export function getStationImageAsset(stationName) {
  return STATION_IMAGE_MAPPING[stationName] || {
    ...STORED_IMAGE_CATALOG[0],
    stationName,
    isReusedAsset: true,
    reuseNote: 'Reused demonstration asset from backend image store',
    originalUrl: storedDemoImageUrl(STORED_IMAGE_CATALOG[0].imageId),
    annotatedUrl: storedDemoAnnotatedUrl(STORED_IMAGE_CATALOG[0].imageId),
  };
}
