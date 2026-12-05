import React, { Suspense, lazy } from 'react';
import { ToolRuntimeProps } from '../types/tool';

const ConvertersToolView = lazy(() =>
  import('./ConvertersTools').then((m) => ({ default: m.ConvertersToolView }))
);
const CalculatorsToolView = lazy(() =>
  import('./CalculatorsTools').then((m) => ({ default: m.CalculatorsToolView }))
);
const QrBarcodeToolView = lazy(() =>
  import('./QrBarcodeTools').then((m) => ({ default: m.QrBarcodeToolView }))
);
const ImageToolsView = lazy(() =>
  import('./ImageTools').then((m) => ({ default: m.ImageToolsView }))
);
const PdfToolsView = lazy(() =>
  import('./PdfTools').then((m) => ({ default: m.PdfToolsView }))
);
const TextToolsView = lazy(() =>
  import('./TextTools').then((m) => ({ default: m.TextToolsView }))
);
const FileArchiveToolsView = lazy(() =>
  import('./FileArchiveTools').then((m) => ({ default: m.FileArchiveToolsView }))
);
const ProductivityToolView = lazy(() =>
  import('./ProductivityTools').then((m) => ({ default: m.ProductivityToolView }))
);
const DeveloperToolsView = lazy(() =>
  import('./DeveloperTools').then((m) => ({ default: m.DeveloperToolsView }))
);
const NetworkToolsView = lazy(() =>
  import('./NetworkTools').then((m) => ({ default: m.NetworkToolsView }))
);
const SecurityToolsView = lazy(() =>
  import('./SecurityTools').then((m) => ({ default: m.SecurityToolsView }))
);
const EducationToolsView = lazy(() =>
  import('./EducationTools').then((m) => ({ default: m.EducationToolsView }))
);
const EverydayToolsView = lazy(() =>
  import('./EverydayTools').then((m) => ({ default: m.EverydayToolsView }))
);

const ToolSkeleton: React.FC = () => (
  <div className="rounded-2xl bg-neutral-100 dark:bg-neutral-900 border border-black/10 dark:border-white/10 p-6 space-y-4 animate-pulse">
    <div className="h-5 w-44 rounded bg-black/10 dark:bg-white/10" />
    <div className="h-12 w-full rounded-xl bg-black/10 dark:bg-white/10" />
    <div className="h-28 w-full rounded-xl bg-black/10 dark:bg-white/10" />
  </div>
);

export const ToolRenderer: React.FC<ToolRuntimeProps> = (props) => {
  const { category } = props.tool;
  return (
    <Suspense fallback={<ToolSkeleton />}>
      {category === 'converters' && <ConvertersToolView {...props} />}
      {category === 'calculators' && <CalculatorsToolView {...props} />}
      {category === 'qr-barcode' && <QrBarcodeToolView {...props} />}
      {category === 'image' && <ImageToolsView {...props} />}
      {category === 'pdf' && <PdfToolsView {...props} />}
      {category === 'text' && <TextToolsView {...props} />}
      {category === 'file' && <FileArchiveToolsView {...props} />}
      {category === 'productivity' && <ProductivityToolView {...props} />}
      {category === 'developer' && <DeveloperToolsView {...props} />}
      {category === 'network' && <NetworkToolsView {...props} />}
      {category === 'security' && <SecurityToolsView {...props} />}
      {category === 'education' && <EducationToolsView {...props} />}
      {category === 'everyday' && <EverydayToolsView {...props} />}
    </Suspense>
  );
};
