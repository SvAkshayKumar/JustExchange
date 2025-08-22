// src/components/FileList.tsx

import React, { useState, useEffect } from 'react';
// --- ADDED: Import Loader2 for the spinner ---
import { Download, Clock, FileText, Trash2, Loader2 } from 'lucide-react';
import { FileRecord } from './RoomPage'; 

// --- CHANGED: Update the props interface to accept the new prop ---
interface FileListProps {
  files: FileRecord[];
  onDownload: (file: FileRecord) => void;
  onDelete: (file: FileRecord) => void;
  downloadingFileId: string | null; // This tells us which file is currently downloading
}

const FileList: React.FC<FileListProps> = ({ files, onDownload, onDelete, downloadingFileId }) => {
  const [timeLeft, setTimeLeft] = useState<Record<string, number>>({});

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date().getTime();
      const newTimeLeft: Record<string, number> = {};
      files.forEach(file => {
        const expiryTime = file.expires_at ? new Date(file.expires_at).getTime() : 0;
        const remaining = expiryTime > 0 ? Math.max(0, expiryTime - now) : Infinity;
        newTimeLeft[file.id] = remaining;
      });
      setTimeLeft(newTimeLeft);
    }, 1000);
    return () => clearInterval(interval);
  }, [files]);

  const formatTimeLeft = (milliseconds: number) => {
    if (milliseconds === Infinity) return 'Never expires';
    if (milliseconds <= 0) return 'Expired';
    const minutes = Math.floor(milliseconds / (1000 * 60));
    const seconds = Math.floor((milliseconds % (1000 * 60)) / 1000);
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getTimeColor = (milliseconds: number) => {
    if (milliseconds === Infinity) return 'text-gray-500';
    const minutes = milliseconds / (1000 * 60);
    if (minutes > 10) return 'text-green-600';
    if (minutes > 5) return 'text-yellow-600';
    return 'text-red-600';
  };

  if (files.length === 0) {
    return (
      <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-lg">
        <FileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
        <p className="text-gray-500 font-medium">No files have been shared yet</p>
        <p className="text-sm text-gray-400 mt-1">Uploaded files will appear here in real-time.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
      {files.map(file => {
        // This boolean tells us if THIS specific file is the one being downloaded.
        const isExpired = (timeLeft[file.id] || 0) <= 0;
        const isDownloading = downloadingFileId === file.id;

        return (
          <div
            key={file.id}
            className={`rounded-lg p-3 border border-gray-200 transition-all ${
              isExpired ? 'bg-gray-100 opacity-60' : 'bg-gray-50 hover:shadow-sm hover:border-gray-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex-1 min-w-0 flex items-center gap-3">
                <FileText className="w-5 h-5 text-gray-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate" title={file.original_name}>
                    {file.original_name}
                  </p>
                  <div className="flex items-center space-x-4 mt-1">
                    <p className="text-xs text-gray-500">{formatFileSize(file.file_size)}</p>
                    <div className="flex items-center space-x-1">
                      <Clock className="w-3 h-3 text-gray-400" />
                      <span className={`text-xs font-medium ${getTimeColor(timeLeft[file.id] || 0)}`}>
                        {formatTimeLeft(timeLeft[file.id] || 0)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-1 ml-4">
                <button
                  onClick={() => onDownload(file)}
                  className="p-2 text-blue-600 hover:bg-blue-100 rounded-full transition-colors disabled:cursor-not-allowed disabled:text-gray-400 disabled:hover:bg-transparent"
                  title={isExpired ? "File has expired" : "Download file"}
                  disabled={isExpired || !!downloadingFileId}
                >
                  {isDownloading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                </button>
                {/* --- UPDATED: Delete button is now disabled when expired --- */}
                <button
                  onClick={() => onDelete(file)}
                  className="p-2 text-red-600 hover:bg-red-100 rounded-full transition-colors disabled:cursor-not-allowed disabled:text-gray-400 disabled:hover:bg-transparent"
                  title={isExpired ? "File has expired" : "Delete file"}
                  disabled={isExpired}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default FileList;