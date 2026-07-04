type FileIcon = {
  src: string;
};

const FILE_ICONS_BY_EXTENSION: Record<string, FileIcon> = {
  doc: { src: "/file-icons/microsoft-word-current.svg" },
  docm: { src: "/file-icons/microsoft-word-current.svg" },
  docx: { src: "/file-icons/microsoft-word-current.svg" },
  dot: { src: "/file-icons/microsoft-word-current.svg" },
  dotm: { src: "/file-icons/microsoft-word-current.svg" },
  dotx: { src: "/file-icons/microsoft-word-current.svg" },
  csv: { src: "/file-icons/microsoft-excel-current.svg" },
  xls: { src: "/file-icons/microsoft-excel-current.svg" },
  xlsb: { src: "/file-icons/microsoft-excel-current.svg" },
  xlsm: { src: "/file-icons/microsoft-excel-current.svg" },
  xlsx: { src: "/file-icons/microsoft-excel-current.svg" },
  xltm: { src: "/file-icons/microsoft-excel-current.svg" },
  xltx: { src: "/file-icons/microsoft-excel-current.svg" },
  pot: { src: "/file-icons/microsoft-powerpoint-current.svg" },
  potm: { src: "/file-icons/microsoft-powerpoint-current.svg" },
  potx: { src: "/file-icons/microsoft-powerpoint-current.svg" },
  pps: { src: "/file-icons/microsoft-powerpoint-current.svg" },
  ppsm: { src: "/file-icons/microsoft-powerpoint-current.svg" },
  ppsx: { src: "/file-icons/microsoft-powerpoint-current.svg" },
  ppt: { src: "/file-icons/microsoft-powerpoint-current.svg" },
  pptm: { src: "/file-icons/microsoft-powerpoint-current.svg" },
  pptx: { src: "/file-icons/microsoft-powerpoint-current.svg" },
  exe: { src: "/file-icons/windows-executable-current.png" },
  avif: { src: "/file-icons/windows-avif-current.png" },
  bmp: { src: "/file-icons/windows-bmp-current.png" },
  gif: { src: "/file-icons/windows-gif-current.png" },
  heic: { src: "/file-icons/windows-heic-current.png" },
  heif: { src: "/file-icons/windows-heif-current.png" },
  ico: { src: "/file-icons/windows-ico-current.png" },
  jpe: { src: "/file-icons/windows-jpe-current.png" },
  jpeg: { src: "/file-icons/windows-jpeg-current.png" },
  jpg: { src: "/file-icons/windows-jpg-current.png" },
  png: { src: "/file-icons/windows-png-current.png" },
  svg: { src: "/file-icons/windows-svg-current.png" },
  tif: { src: "/file-icons/windows-tif-current.png" },
  tiff: { src: "/file-icons/windows-tiff-current.png" },
  webp: { src: "/file-icons/windows-webp-current.png" },
  pdf: { src: "/file-icons/windows-pdf-current.png" },
  java: { src: "/file-icons/windows-text-current.png" },
  json: { src: "/file-icons/windows-text-current.png" },
  markdown: { src: "/file-icons/windows-text-current.png" },
  md: { src: "/file-icons/windows-text-current.png" },
  sql: { src: "/file-icons/windows-text-current.png" },
  txt: { src: "/file-icons/windows-text-current.png" },
  xml: { src: "/file-icons/windows-text-current.png" },
  zip: { src: "/file-icons/windows-zip-current.png" },
};

export function getFileIcon(path: string) {
  const extension = getFileExtension(path);

  if (!extension) return null;

  return FILE_ICONS_BY_EXTENSION[extension] ?? null;
}

function getFileExtension(path: string) {
  const fileName = path.replace(/[\\/]+$/, "").split(/[\\/]/).pop() ?? path;
  const dotIndex = fileName.lastIndexOf(".");

  if (dotIndex <= 0 || dotIndex === fileName.length - 1) return "";

  return fileName.slice(dotIndex + 1).toLowerCase();
}
