export const APP_VERSION = '2.2.15';

export const APP_DIRECT_APK_URL = './Vyc-Versa-latest.apk';
export const APP_APK_FILENAME = 'Vyc-Versa-latest.apk';

export const APP_DOWNLOAD_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/download/v2.2.15/Vyc-Versa-latest.apk';

export const APP_CHECKSUM_URL = './Vyc-Versa-latest.apk.sha256';

export const APP_RELEASES_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/tag/v2.2.15';

export const APP_APK_SHA256 =
  'e6de444c116ac34206520a59878e23fd409397a26bbb7be3fb9af5e4f923d97c';

export const APP_CERT_SHA256 =
  '72791a228ef5f380f5cbacb2ae37eed472e4558cb97ca893fc0846efc8493b92';

export const APP_APK_SIZE_LABEL = '3.76 MB';

export const SPIDERMAN_VERSION = '2.2.17';
export const SPIDERMAN_TAG = 'v2.2.17-spiderman';
export const SPIDERMAN_DIRECT_APK_URL = './Vyc-Versa-SpiderMan-Edition.apk';
export const SPIDERMAN_APK_FILENAME = 'Vyc-Versa-SpiderMan-Edition.apk';
export const SPIDERMAN_DOWNLOAD_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/download/v2.2.17-spiderman/Vyc-Versa-SpiderMan-Edition.apk';
export const SPIDERMAN_CHECKSUM_URL = './Vyc-Versa-SpiderMan-Edition.apk.sha256';
export const SPIDERMAN_RELEASES_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/tag/v2.2.17-spiderman';
export const SPIDERMAN_APK_SHA256 =
  'bed1fc5b544c2498c5f51694d3547fe51486397708260c02c274d863e08ba3ae';
export const SPIDERMAN_APK_SIZE_LABEL = '4.06 MB';

export const IRONMAN_VERSION = '2.2.16';
export const IRONMAN_TAG = 'v2.2.16-ironman';
export const IRONMAN_DIRECT_APK_URL = './Vyc-Versa-IronMan-Edition.apk';
export const IRONMAN_APK_FILENAME = 'Vyc-Versa-IronMan-Edition.apk';
export const IRONMAN_DOWNLOAD_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/download/v2.2.16-ironman/Vyc-Versa-IronMan-Edition.apk';
export const IRONMAN_CHECKSUM_URL = './Vyc-Versa-IronMan-Edition.apk.sha256';
export const IRONMAN_RELEASES_URL =
  'https://github.com/royals123pk/VYC-VERSA/releases/tag/v2.2.16-ironman';
export const IRONMAN_APK_SHA256 =
  '8c6dbfc1d32f61fb8bc43e380faae847c8618e908ad92f6d5494181fdf82c35a';
export const IRONMAN_APK_SIZE_LABEL = '3.83 MB';

export const GITHUB_REPO_URL = 'https://github.com/royals123pk/VYC-VERSA';

export interface AboutHighlight {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  icon: 'compass' | 'layers' | 'sparkles' | 'shield';
}

export const ABOUT_HIGHLIGHTS: AboutHighlight[] = [
  {
    id: 'what',
    eyebrow: 'What It Is',
    title: 'One Unified Digital Workspace',
    description:
      'Vyc Versa brings 130 everyday utilities, converters, PDF & image processors, QR tools, and productivity companions into a single calm interface.',
    icon: 'compass',
  },
  {
    id: 'purpose',
    eyebrow: 'Main Purpose',
    title: 'Zero Single-Use Clutter',
    description:
      'Built to replace dozens of ad-heavy websites and scattered single-purpose apps with fast, reliable processing directly on your own device.',
    icon: 'layers',
  },
  {
    id: 'unique',
    eyebrow: 'What Makes It Unique',
    title: 'Spatial Ergonomics & Reach',
    description:
      'Engineered with translucent liquid-glass controls, hierarchical swipe navigation, and a thumb-friendly vertical toolbar built for modern mobile screens.',
    icon: 'sparkles',
  },
  {
    id: 'why',
    eyebrow: 'Why Experience It',
    title: 'Private, Offline-First Speed',
    description:
      'Sensitive files, documents, and personal notes never need to leave your phone. Launch tools instantly whether you are online or completely offline.',
    icon: 'shield',
  },
];

export interface FeatureItem {
  id: string;
  title: string;
  description: string;
  tag: string;
  icon:
    | 'grid'
    | 'fileText'
    | 'image'
    | 'qrCode'
    | 'bell'
    | 'shieldCheck'
    | 'clock'
    | 'placeholder';
  isPlaceholder?: boolean;
}

export const APP_FEATURES: FeatureItem[] = [
  {
    id: 'suite',
    title: '130 Tools Across 13 Categories',
    description:
      'Converters, calculators, text utilities, file & archive tools, developer formatters, network checks, security generators, and everyday helpers.',
    tag: 'Verified Core',
    icon: 'grid',
  },
  {
    id: 'pdf',
    title: 'On-Device PDF Studio',
    description:
      'Merge, split, compress, reorder, rotate, watermark, render PDF pages to PNG, and encrypt documents locally with AES-256-GCM.',
    tag: 'PDF & Docs',
    icon: 'fileText',
  },
  {
    id: 'image',
    title: 'Image Processing Lab',
    description:
      'Compress, resize, crop, rotate, watermark, sample palette colors, remove backgrounds, and convert photos into single or separate PDFs.',
    tag: 'Media Lab',
    icon: 'image',
  },
  {
    id: 'qr',
    title: 'QR & Barcode Suite',
    description:
      'Scan QR codes and barcodes via live camera or photo upload, and export crisp SVG/PNG codes for links, Wi-Fi cards, and vCards.',
    tag: 'Camera & Export',
    icon: 'qrCode',
  },
  {
    id: 'notifications',
    title: 'Native Alerts & Custom Sounds',
    description:
      'Dedicated Android channels for Timers, Conversions & Downloads plus selectable sound chimes like Web Shooter Pulse and Cyber Ping.',
    tag: 'Alerts & Audio',
    icon: 'bell',
  },
  {
    id: 'timers',
    title: 'Custom Wallpaper & Web Themes',
    description:
      'Upload your own gallery photo as the app background with adjustable dim levels, plus Spider-Man Webs and Iron Man themes.',
    tag: 'Personalization',
    icon: 'image',
  },
  {
    id: 'privacy',
    title: 'Hardened App Security',
    description:
      'APK Signature v2/v3, R8 minification, allowBackup=false, HTTPS-only cleartext lock, AES-256-GCM Privacy Vault, and zero ad SDKs.',
    tag: 'Hardened Security',
    icon: 'shieldCheck',
  },
  {
    id: 'placeholder-upcoming',
    title: 'Focus & Productivity Timers',
    description:
      'Wall-clock accurate Pomodoro and Countdown timers, world clocks, daily planner, habit tracker, to-do list, and local notes.',
    tag: 'Time & Focus',
    icon: 'clock',
  },
];

export interface WhyChooseItem {
  id: string;
  metric: string;
  title: string;
  description: string;
}

export const WHY_CHOOSE_ITEMS: WhyChooseItem[] = [
  {
    id: 'local-speed',
    metric: '01',
    title: 'Instant On-Device Execution',
    description:
      'Documents, images, archives, and calculations run directly in local memory without waiting on remote upload queues.',
  },
  {
    id: 'privacy',
    metric: '02',
    title: 'Designed Around Your Privacy',
    description:
      'Sensitive security tools never log output to history, and local tools work seamlessly even in airplane or offline mode.',
  },
  {
    id: 'spatial-design',
    metric: '03',
    title: 'Calm Spatial Craftsmanship',
    description:
      'Refined layered glass surfaces, adaptive light/dark visual presets, and distraction-free spacing make complex utilities effortless.',
  },
  {
    id: 'android-integration',
    metric: '04',
    title: 'Native Android Reliability',
    description:
      'Hierarchical hardware back gestures, foreground background-task safety, and direct Downloads saving feel genuinely native.',
  },
];
