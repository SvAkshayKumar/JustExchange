import React, { useState, useEffect, useCallback } from 'react';
import FileUpload from './FileUpload';
import FileList from './FileList';
import { ArrowLeft, Copy, Check } from 'lucide-react';
import { supabase } from '../lib/supabase';

// Make sure these types are exported so other components can use them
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

  const copyRoomCode = async () => {
    await navigator.clipboard.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFileUpload = async (file: File) => {
    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `${room.id}/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('files')
        .upload(filePath, file);
      if (uploadError) throw uploadError;
      
      const { data: { publicUrl } } = supabase.storage
        .from('files')
        .getPublicUrl(filePath);
      
      const { error: dbError } = await supabase
        .from('files')
        .insert([{
          room_id: room.id,
          original_name: file.name,
          file_url: publicUrl,
          file_size: file.size,
          storage_path: filePath
        }]);
      if (dbError) throw dbError;
      
    } catch (error) {
      console.error('Upload error:', error);
      alert('Failed to upload file. Please try again.');
      throw error;
    }
  };

  const handleFileDownload = (file: FileRecord) => {
    const link = document.createElement('a');
    link.href = file.file_url;
    link.download = file.original_name;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileDelete = async (file: FileRecord) => {
    try {
      // Real-time will handle the UI update for everyone.
      await supabase.storage.from('files').remove([file.storage_path]);
      await supabase.from('files').delete().eq('id', file.id);
    } catch (error) {
      console.error('Delete error:', error);
      alert('Failed to delete file. Please try again.');
    }
  };

  // --- CHANGED: Now filters out expired files from the start ---
  const fetchFiles = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('files')
        .select('*')
        .eq('room_id', room.id)
        .gt('expires_at', new Date().toISOString()) // Only get non-expired files
        .order('uploaded_at', { ascending: false });
      
      if (error) throw error;
      setFiles(data || []);
    } catch (error) {
      console.error('Error fetching files:', error);
    }
  }, [room.id]);


  // --- CHANGED: Now intelligently processes the real-time payload ---
  useEffect(() => {
    fetchFiles();
    
    const subscription = supabase
      .channel(`room-${room.id}`)
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'files', filter: `room_id=eq.${room.id}`}, 
        (payload) => {
          console.log('Real-time change received!', payload);

          if (payload.eventType === 'INSERT') {
            const newFile = payload.new as FileRecord;
            const isExpired = new Date(newFile.expires_at).getTime() < Date.now();
            
            if (!isExpired) {
              setFiles(currentFiles => {
                if (currentFiles.some(f => f.id === newFile.id)) return currentFiles;
                return [newFile, ...currentFiles];
              });
            }
          }

          if (payload.eventType === 'DELETE') {
            const deletedFileId = payload.old.id;
            setFiles(currentFiles => currentFiles.filter(file => file.id !== deletedFileId));
          }
        }
      )
      .subscribe();
    
    return () => {
      subscription.unsubscribe();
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
              <p className="font-mono text-xl tracking-wider text-gray-800 pl-2">
                {room.code}
              </p>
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
            <FileList files={files} onDownload={handleFileDownload} onDelete={handleFileDelete} />
          </section>
        </main>
      </div>
    </div>
  );
};

export default RoomPage;