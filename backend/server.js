// Load backend/.env before anything else, so every route file can read process.env.
import "dotenv/config";
import express from "express";
import http from "http";
import cors from "cors";
import { Server } from "socket.io";

import connectDB from "./config/db.js";
import { runMigrations } from "./utils/migrations.js";
import { startAutoRelease } from "./utils/trades.js";

import userRoutes from "./routes/userRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import matchRoutes from "./routes/match.js";
import serviceRequestRoutes from "./routes/serviceRequests.js";
import chatRoutes from "./routes/chat.js";
import agreementRoutes from "./routes/agreement.js"; 
import creditRoutes from "./routes/credits.js";
import reviewRoutes from "./routes/reviews.js";      

// Address of the React app, for CORS. Set CLIENT_URL in backend/.env when deploying.
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:3000";

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: CLIENT_URL },
});

app.use(express.json());
app.use(cors({ origin: CLIENT_URL }));

app.use((req, res, next) => {
  req.io = io;
  next();
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/match", matchRoutes);
app.use("/api/service-requests", serviceRequestRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/agreement", agreementRoutes); 
app.use("/api/credits", creditRoutes);
app.use("/api/reviews", reviewRoutes);  

app.get("/", (req, res) => {
  res.send("Freelancer Skill Exchange API is running...");
});

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("skillUpdated", () => {
    socket.broadcast.emit("refreshMatches");
  });

  socket.on("newServiceRequest", ({ toEmail }) => {
    socket.broadcast.emit("newServiceRequestNotification", { toEmail });
  });

  socket.on("startChat", ({ user1, user2 }) => {
    io.emit("openChat", { user1, user2 });
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

app.use((req, res, next) => {
  const error = new Error("Not Found");
  error.status = 404;
  next(error);
});

app.use((error, req, res, next) => {
  res.status(error.status || 500).json({
    message: error.message || "Server Error",
  });
});

const PORT = process.env.PORT || 5000;
connectDB().then(async () => {
  await runMigrations().catch((err) => console.error("[migrations] failed:", err.message));
  server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  startAutoRelease(io);
});
