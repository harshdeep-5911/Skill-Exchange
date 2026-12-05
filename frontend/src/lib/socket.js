import { io } from "socket.io-client";
import { API_URL } from "../config";

// One shared real-time connection for the whole app.
export const socket = io(API_URL, { autoConnect: true });
