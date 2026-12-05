import { useState, useEffect } from "react";
import io from "socket.io-client";
import { API_URL } from "../config";

const socketUrl = API_URL;

export const useSocket = () => {
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const socketInstance = io(socketUrl);
    setSocket(socketInstance);
 
    return () => {
      socketInstance.disconnect();
    };
  }, []);

  return socket;
};
