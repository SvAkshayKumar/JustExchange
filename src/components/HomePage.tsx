import React, { useState } from 'react';
import { Upload, Users, Plus } from 'lucide-react';
import { supabase } from '../lib/supabase';

// Interface for the shape of a Room object
interface Room {
  id: string;
  code: string;
  created_at: string;
}

// Interface for the props the HomePage component expects
interface HomePageProps {
  onRoomJoin: (room: Room) => void;
}

const HomePage: React.FC<HomePageProps> = ({ onRoomJoin }) => {
  const [roomCode, setRoomCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Function to create a new room
  const createRoom = async () => {
    setIsLoading(true);
    setError('');
    try {
      // Generate a random 6-character room code
      const newRoomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      
      const { data, error: insertError } = await supabase
        .from('rooms')
        .insert([{ code: newRoomCode }])
        .select()
        .single();
      
      if (insertError) {
        throw insertError;
      }
      
      // Pass the newly created room data to the parent component
      onRoomJoin(data);

    } catch (err) {
      console.error('Error creating room:', err);
      setError('Failed to create room. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Function to join an existing room
  const joinRoom = async () => {
    if (!roomCode.trim()) {
      setError('Please enter a room code.');
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      const { data, error: selectError } = await supabase
        .from('rooms')
        .select('*')
        .eq('code', roomCode.toUpperCase())
        .single();
      
      if (selectError || !data) {
        setError('Room not found. Please check the code and try again.');
        return;
      }
      
      // Pass the joined room data to the parent component
      onRoomJoin(data);

    } catch (err) {
      console.error('Error joining room:', err);
      setError('Failed to join room. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full">
        
        {/* --- Header Section (Uncommented) --- */}
        <div className="text-center mb-8">
          <div className="mx-auto w-16 h-16 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full flex items-center justify-center mb-4">
            <Upload className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 mb-2">File Share</h1>
          <p className="text-gray-600">Share files instantly with anyone, anywhere</p>
        </div>

        {/* --- Error Display (Uncommented) --- */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6 text-center">
            {error}
          </div>
        )}

        <div className="space-y-4">
          {/* --- Create Room Button (Uncommented) --- */}
          <button
            onClick={createRoom}
            disabled={isLoading}
            className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-4 px-6 rounded-xl font-semibold text-lg hover:from-blue-600 hover:to-indigo-700 transition-all duration-200 flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl"
          >
            <Plus className="w-5 h-5" />
            <span>{isLoading ? 'Creating...' : 'Create New Room'}</span>
          </button>

          <div className="flex items-center my-6">
            <div className="flex-1 border-t border-gray-300"></div>
            <div className="px-4 text-gray-500 font-medium">OR</div>
            <div className="flex-1 border-t border-gray-300"></div>
          </div>

          {/* --- Join Room Form (Uncommented) --- */}
          <div className="space-y-3">
            <input
              type="text"
              value={roomCode}
              onChange={(e) => {
                setRoomCode(e.target.value.toUpperCase());
                setError('');
              }}
              placeholder="ENTER ROOM CODE"
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-center text-lg font-mono tracking-widest"
              maxLength={6}
              onKeyDown={(e) => e.key === 'Enter' && joinRoom()}
            />
            <button
              onClick={joinRoom}
              disabled={isLoading || !roomCode.trim()}
              className="w-full bg-gray-100 text-gray-800 py-4 px-6 rounded-xl font-semibold text-lg hover:bg-gray-200 transition-all duration-200 flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Users className="w-5 h-5" />
              <span>{isLoading ? 'Joining...' : 'Join Room'}</span>
            </button>
          </div>
        </div>

        <div className="mt-8 p-4 bg-gray-50 rounded-xl">
          <h3 className="font-semibold text-gray-800 mb-2">How it works:</h3>
          <ul className="text-sm text-gray-600 space-y-1 list-disc list-inside">
            <li>Create a room to get a unique code.</li>
            <li>Share the code with others to join.</li>
            <li>Upload files to share with everyone in the room.</li>
            <li>Files are temporary and deleted automatically.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default HomePage;