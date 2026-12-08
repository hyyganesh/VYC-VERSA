export const APP_NAME = 'Vyc Versa';
export const APP_VERSION = '2.2.9';
export const APP_SIZE_LABEL = '2.67 MB';
export const APK_FILE_NAME = 'Vyc-Versa-latest.apk';

export const APK_DOWNLOAD_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/download/v2.2.9/Vyc-Versa-latest.apk';

export const APK_CHECKSUM_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/download/v2.2.9/Vyc-Versa-latest.apk.sha256';

export const RELEASES_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/tag/v2.2.9';

export const GITHUB_REPO_URL = 'https://github.com/royals123pk/VYC-VERSA';
export const SUPPORT_EMAIL = 'vycversa07@gmail.com';
export const PRIVACY_POLICY_URL = './privacy-policy.html';

export const APK_SHA256 =
  'd84c3be744108163fa4b18e7ee2c563d10c4f400b312660a33b8a51e55109c48';
export const CERT_SHA256 =
  '72791a228ef5f380f5cbacb2ae37eed472e4558cb97ca893fc0846efc8493b92';

export const DEVELOPER_INFO = {
  name: 'P. Ganesh',
  role: 'App Developer',
  initials: 'PG',
  tagline: 'Creator & Lead Mobile Engineer of Vyc Versa',
  quote:
    '“Great software shouldn’t demand an internet connection, a login wall, or ten separate apps. Craftsmanship means putting 130 calm, dependable tools right in the user’s hand—respecting both their time and their privacy.”',
  quoteAttribution: 'On building Vyc Versa — P. Ganesh, App Developer',
  bio: 'P. Ganesh designed and engineered Vyc Versa around one core obsession: replacing cluttered, ad-heavy utility apps with a single precision-crafted Android workspace. Every screen combines clean spatial ergonomics, on-device security, and real native Android system integration.',
  highlights: [
    { label: 'Utilities Built', value: '130+' },
    { label: 'Core Architecture', value: 'Offline-First' },
    { label: 'Target Platform', value: 'Android 8.0+' },
  ],
};

export interface FeatureCardItem {
  id: string;
  tag: string;
  title: string;
  description: string;
  icon: 'pdf' | 'image' | 'converter' | 'qr' | 'bell' | 'shield';
}

export const LANDING_FEATURES: FeatureCardItem[] = [
  {
    id: 'pdf-studio',
    tag: 'PDF & Docs',
    title: 'On-Device PDF Studio',
    description:
      'Merge, split, compress, rotate, reorder pages, watermark, extract PNGs, and lock PDFs with AES-256-GCM encryption locally.',
    icon: 'pdf',
  },
  {
    id: 'image-lab',
    tag: 'Media Lab',
    title: 'Precision Image Lab',
    description:
      'Resize pixel dimensions, compress to WebP/JPEG, crop, watermark, strip backgrounds, sample color palettes, and export photos to PDF.',
    icon: 'image',
  },
  {
    id: 'converters-calc',
    tag: '13 Categories',
    title: '130+ Tools & Converters',
    description:
      'Unit & currency converters, scientific & finance calculators, developer JSON/JWT/regex formatters, archive tools, and study helpers.',
    icon: 'converter',
  },
  {
    id: 'qr-suite',
    tag: 'Camera & Export',
    title: 'QR & Barcode Suite',
    description:
      'Scan QR codes and barcodes offline via camera or gallery image, and generate high-DPI SVG/PNG codes for URLs, Wi-Fi, and contacts.',
    icon: 'qr',
  },
  {
    id: 'android-alerts',
    tag: 'Native Service',
    title: 'Live Android Notifications',
    description:
      'Background countdown and Pomodoro timers continue ticking in the Android notification panel with Pause, Resume, and completion alerts.',
    icon: 'bell',
  },
  {
    id: 'local-privacy',
    tag: 'Zero Ads',
    title: 'Encrypted Vault & Privacy',
    description:
      'Zero ad networks, zero analytics trackers, and strict HTTPS-only transport. Your files and notes stay stored directly on your device.',
    icon: 'shield',
  },
];

export const TOOL_CATEGORY_PILLS = [
  'PDF Tools',
  'Image Lab',
  'Converters',
  'Calculators',
  'Productivity & Timers',
  'File & ZIP Archive',
  'QR & Barcodes',
  'Developer Utilities',
  'Text Studio',
  'Security & Vault',
  'Network Checks',
  'Education',
  'Everyday Helpers',
];
