import {
  FileImage,
  FileText,
  FileVideo,
  FileAudio,
  File,
  Image,
  Video,
  Music,
  FileType,
} from 'lucide-react';

// Format icons mapping - maps extension to icon component
export const FORMAT_ICONS: Record<string, typeof FileImage> = {
  // Images
  'png': FileImage,
  'jpg': FileImage,
  'jpeg': FileImage,
  'webp': FileImage,
  'bmp': FileImage,
  'gif': FileImage,
  'tiff': FileImage,
  'tif': FileImage,
  'svg': Image,
  'heic': FileImage,
  'jfif': FileImage,

  // Documents
  'pdf': FileText,
  'docx': FileType,

  // Audio
  'mp3': FileAudio,
  'wav': FileAudio,
  'ogg': FileAudio,
  'flac': FileAudio,
  'm4a': FileAudio,

  // Video
  'mp4': FileVideo,
  'mov': FileVideo,
  'avi': FileVideo,
  'mkv': FileVideo,
  'wmv': FileVideo,
  'webm': FileVideo,
};

// Format category icons
export const CATEGORY_ICONS: Record<string, typeof FileImage> = {
  'Images': FileImage,
  'Image': FileImage,
  'Documents': FileText,
  'Document': FileText,
  'Audio': Music,
  'Video': Video,
};

// Format groups with icons
export const FORMAT_GROUPS_WITH_ICONS = [
  {
    label: 'Images',
    icon: 'Image',
    formats: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tiff', 'tif', 'svg', 'heic', 'jfif'],
  },
  {
    label: 'Documents',
    icon: 'Document',
    formats: ['pdf', 'docx'],
  },
  {
    label: 'Audio',
    icon: 'Audio',
    formats: ['mp3', 'wav', 'ogg', 'flac', 'm4a'],
  },
  {
    label: 'Video',
    icon: 'Video',
    formats: ['mp4', 'mov', 'avi', 'mkv', 'wmv', 'webm'],
  },
];

// Get icon component for a format
export function getFormatIcon(ext: string): typeof FileImage {
  const normalizedExt = ext.toLowerCase().replace(/^\./, '');
  return FORMAT_ICONS[normalizedExt] || File;
}