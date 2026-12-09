export const APP_NAME = 'Vyc Versa';
export const APP_VERSION = '2.2.15';
export const APP_SIZE_LABEL = '3.76 MB';
export const APK_FILE_NAME = 'Vyc-Versa-latest.apk';
export const APK_DIRECT_URL = './Vyc-Versa-latest.apk';

export const APK_DOWNLOAD_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/download/v2.2.15/Vyc-Versa-latest.apk';

export const APK_CHECKSUM_URL = './Vyc-Versa-latest.apk.sha256';

export const RELEASES_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/tag/v2.2.15';

export const GITHUB_REPO_URL = 'https://github.com/royals123pk/VYC-VERSA';
export const SUPPORT_EMAIL = 'vycversa07@gmail.com';
export const PRIVACY_POLICY_URL = './privacy-policy.html';

export const APK_SHA256 =
  'e6de444c116ac34206520a59878e23fd409397a26bbb7be3fb9af5e4f923d97c';
export const CERT_SHA256 =
  '72791a228ef5f380f5cbacb2ae37eed472e4558cb97ca893fc0846efc8493b92';

export const SPIDERMAN_VERSION = '2.2.17';
export const SPIDERMAN_SIZE_LABEL = '4.06 MB';
export const SPIDERMAN_APK_FILE_NAME = 'Vyc-Versa-SpiderMan-Edition.apk';
export const SPIDERMAN_DIRECT_URL = './Vyc-Versa-SpiderMan-Edition.apk';
export const SPIDERMAN_DOWNLOAD_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/download/v2.2.17-spiderman/Vyc-Versa-SpiderMan-Edition.apk';
export const SPIDERMAN_CHECKSUM_URL = './Vyc-Versa-SpiderMan-Edition.apk.sha256';
export const SPIDERMAN_RELEASES_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/tag/v2.2.17-spiderman';
export const SPIDERMAN_APK_SHA256 =
  '690f1b34083d1b603f94df382da7bceaab8c3e5501f2cc1d3db5f53eddff8f97';

export const IRONMAN_VERSION = '2.2.16';
export const IRONMAN_SIZE_LABEL = '3.83 MB';
export const IRONMAN_APK_FILE_NAME = 'Vyc-Versa-IronMan-Edition.apk';
export const IRONMAN_DIRECT_URL = './Vyc-Versa-IronMan-Edition.apk';
export const IRONMAN_DOWNLOAD_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/download/v2.2.16-ironman/Vyc-Versa-IronMan-Edition.apk';
export const IRONMAN_CHECKSUM_URL = './Vyc-Versa-IronMan-Edition.apk.sha256';
export const IRONMAN_RELEASES_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/tag/v2.2.16-ironman';
export const IRONMAN_APK_SHA256 =
  '8c6dbfc1d32f61fb8bc43e380faae847c8618e908ad92f6d5494181fdf82c35a';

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
    tag: 'Wallpaper & Media',
    title: 'Custom Wallpaper & Image Lab',
    description:
      'Upload your own background photo with adjustable dim overlay, Spider-Man Webs & Iron Man themes, plus resize, crop & Photos-to-PDF tools.',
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
    tag: 'Audio & Alerts',
    title: 'Native Alerts & Custom Sounds',
    description:
      'Background countdown and Pomodoro timers with selectable alert chimes including Web Shooter Pulse, Cyber Ping, and Soft Bell.',
    icon: 'bell',
  },
  {
    id: 'local-privacy',
    tag: 'Hardened Security',
    title: 'AES-256 Vault & Zero Trackers',
    description:
      'APK v2/v3 signed, R8-shrunk, allowBackup=false, HTTPS-only transport, local AES-256-GCM Privacy Vault, and zero ad SDKs.',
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
