import type { FileKind } from '../../types/vault';
import {
  FileCode2,
  FileImage,
  FileText,
  Folder,
  FolderOpen,
} from 'lucide-react';

interface FileIconProps {
  kind: FileKind;
  open?: boolean;
  className?: string;
}

export function FileKindIcon({ kind, open = false, className = 'w-4 h-4' }: FileIconProps) {
  switch (kind) {
    case 'folder':
      return open ? (
        <FolderOpen className={`${className} text-amber-500`} />
      ) : (
        <Folder className={`${className} text-amber-500`} />
      );
    case 'note':
      return <FileText className={`${className} text-sky-500`} />;
    case 'canvas':
      return <FileCode2 className={`${className} text-violet-500`} />;
    case 'pdf':
      return <FileText className={`${className} text-rose-500`} />;
    case 'image':
      return <FileImage className={`${className} text-emerald-500`} />;
  }
}
