// src/components/RoomPage.tsx

import React, { useState, useEffect, useCallback } from 'react';
import FileUpload from './FileUpload';
import FileList from './FileList';
// --- ADDED: Import Loader2 for the download spinner ---
import { ArrowLeft, Copy, Check } from 'lucide-react'; 
import { supabase } from '../lib/supabase';

export interface FileRecord {
  id: string;
  room_id: string;
  original_name: string;
  file_url: string;
  file_size: number;
  storage_path: string;
  uploaded_at: string;
  expires_at: string;
}

export interface Room {
  id: string;
  code: string;
}

interface RoomPageProps {
  room: Room;
  onLeave: () => void;
}

const RoomPage: React.FC<RoomPageProps> = ({ room, onLeave }) => {
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [copied, setCopied] = useState(false);
  // --- ADDED: State to track which file is currently being downloaded ---
  const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null);

  const copyRoomCode = async () => {
    await navigator.clipboard.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFileUpload = async (file: File) => {
    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `${room.id}/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
      
      await supabase.storage.from('files').upload(filePath, file);
      const { data: { publicUrl } } = supabase.storage.from('files').getPublicUrl(filePath);
      
      await supabase.from('files').insert([{
        room_id: room.id,
        original_name: file.name,
        file_url: publicUrl,
        file_size: file.size,
        storage_path: filePath
      }]);
      
    } catch (error) {
      console.error('Upload error:', error);
      alert('Failed to upload file. Please try again.');
      throw error;
    }
  };

  // --- UPDATED: This is the new, robust download function that forces downloads ---
  const handleFileDownload = async (file: FileRecord) => {
    // Prevent multiple downloads at once
    if (downloadingFileId) return;

    setDownloadingFileId(file.id);
    try {
      // 1. Fetch the file data from its public URL.
      const response = await fetch(file.file_url);
      if (!response.ok) throw new Error('File not found or access denied.');

      // 2. Convert the response data into a Blob.
      const blob = await response.blob();

      // 3. Create a temporary "object URL" from the Blob.
      const objectUrl = window.URL.createObjectURL(blob);

      // 4. Create a hidden link element with the 'download' attribute.
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = file.original_name; // This forces the download dialog.
      document.body.appendChild(link);
      
      // 5. Click the link to trigger the download.
      link.click();

      // 6. Clean up by removing the link and the temporary URL.
      document.body.removeChild(link);
      window.URL.revokeObjectURL(objectUrl);

    } catch (error) {
      console.error('Download failed:', error);
      alert('Could not download the file.');
    } finally {
      // Always reset the downloading state.
      setDownloadingFileId(null);
    }
  };

  const handleFileDelete = async (file: FileRecord) => {
    try {
      await supabase.storage.from('files').remove([file.storage_path]);
      await supabase.from('files').delete().eq('id', file.id);
    } catch (error) {
      console.error('Delete error:', error);
      alert('Failed to delete file. Please try again.');
    }
  };

  const fetchFiles = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('files')
        .select('*')
        .eq('room_id', room.id)
        .gt('expires_at', new Date().toISOString())
        .order('uploaded_at', { ascending: false });
      
      if (error) throw error;
      setFiles(data || []);
    } catch (error) {
      console.error('Error fetching files:', error);
    }
  }, [room.id]);

  useEffect(() => {
    fetchFiles();
    
    const channel = supabase
      .channel(`room-${room.id}`)
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'files', filter: `room_id=eq.${room.id}`}, 
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newFile = payload.new as FileRecord;
            if (new Date(newFile.expires_at).getTime() > Date.now()) {
              setFiles(currentFiles => [newFile, ...currentFiles]);
            }
          }
          if (payload.eventType === 'DELETE') {
            setFiles(currentFiles => currentFiles.filter(file => file.id !== payload.old.id));
          }
        }
      )
      .subscribe();
    
    return () => {
      supabase.removeChannel(channel);
    };
  }, [room.id, fetchFiles]);

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6">
      <div className="max-w-7xl mx-auto">
        <header className="bg-white rounded-2xl shadow-lg p-6 mb-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <button onClick={onLeave} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                <ArrowLeft className="w-6 h-6 text-gray-600" />
              </button>
              <div>
                <h1 className="text-2xl font-bold text-gray-800">File Share Room</h1>
                <p className="text-gray-600">Share files instantly and securely</p>
              </div>
            </div>
            <div className="flex items-center space-x-2 bg-gray-100 p-2 rounded-xl">
              <p className="font-mono text-xl tracking-wider text-gray-800 pl-2">{room.code}</p>
              <button onClick={copyRoomCode} className="p-2 bg-white shadow-sm hover:bg-gray-50 rounded-lg transition-colors" title="Copy room code">
                {copied ? <Check className="w-5 h-5 text-green-600" /> : <Copy className="w-5 h-5 text-gray-600" />}
              </button>
            </div>
          </div>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <section className="lg:col-span-2 bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Upload Files</h2>
            <FileUpload onFileUpload={handleFileUpload} />
            <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-sm text-yellow-800">
                Files are automatically deleted after 30 minutes.
              </p>
            </div>
          </section>

          <section className="lg:col-span-3 bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">
              Shared Files ({files.length})
            </h2>
            {/* --- UPDATED: Pass the new downloadingFileId prop to FileList --- */}
            <FileList 
              files={files} 
              onDownload={handleFileDownload}
              onDelete={handleFileDelete}
              downloadingFileId={downloadingFileId} 
            />
          </section>
        </main>
      </div>
    </div>
  );
};

export default RoomPage;