import React, { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, CheckCircle2 } from "lucide-react";
import { cn } from "../lib/utils";

export interface DropzoneTheme {
  label: string;
  base: string;
  active: string;
  uploaded: string;
  iconBase: string;
  textBase: string;
  textSub: string;
  iconReady: string;
  textReady: string;
}

interface DropZoneProps {
  label: string;
  file: File | null;
  onDropFile: (file: File) => void;
  customTheme: DropzoneTheme;
}

export function SingleFileDropzone({ label, file, onDropFile, customTheme }: DropZoneProps) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles && acceptedFiles.length > 0) {
        onDropFile(acceptedFiles[0]);
      }
    },
    [onDropFile]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxFiles: 1,
    accept: {
      "text/plain": [".txt", ".cfg", ".conf", ".json"],
    },
  });

  return (
    <div className="flex flex-col space-y-2">
      <span className={cn("text-sm tracking-tight font-semibold", customTheme.label)}>
        {label}
      </span>
      <div
        {...getRootProps()}
        className={cn(
          "relative flex flex-col items-center justify-center p-6 border-dashed cursor-pointer",
          isDragActive
            ? customTheme.active
            : file
            ? customTheme.uploaded
            : customTheme.base
        )}
        style={{ borderWidth: "2px" }}
      >
        <input {...getInputProps()} />
        {file ? (
          <div className="flex flex-col items-center space-y-2">
            <CheckCircle2 className={customTheme.iconReady} />
            <span className={cn("text-xs text-center truncate max-w-[200px]", customTheme.textReady)}>
              {file.name}
            </span>
            <span className={cn("text-[10px]", customTheme.textSub)}>
              {(file.size / 1024).toFixed(1)} KB
            </span>
          </div>
        ) : (
          <div className="flex flex-col items-center space-y-3">
            <div className={customTheme.iconBase}>
              <UploadCloud className="w-6 h-6" />
            </div>
            <div className="text-center">
              <p className={cn("text-sm", customTheme.textBase)}>Click or drag file here</p>
              <p className={cn("text-xs mt-1", customTheme.textSub)}>.txt, .cfg, .conf</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
