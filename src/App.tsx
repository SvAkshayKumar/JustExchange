import { useState } from 'react';
import HomePage from './components/HomePage';
import RoomPage from './components/RoomPage';

interface Room {
  id: string;
  code: string;
  created_at: string;
}

export default function App() {
  const [currentRoom, setCurrentRoom] = useState<Room | null>(null);

  const handleRoomJoin = (room: Room) => {
    setCurrentRoom(room);
  };

  const handleLeaveRoom = () => {
    setCurrentRoom(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {currentRoom ? (
        <RoomPage room={currentRoom} onLeave={handleLeaveRoom} />
      ) : (
        <HomePage onRoomJoin={handleRoomJoin} />
      )}
    </div>
  );
}