require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const helmet = require("helmet");
const path = require("path");

const { connect } = require("./config/db");
const authRoutes = require("./routes/auth");
const roomRoutes = require("./routes/rooms");
const bookingRoutes = require("./routes/bookings");

const PORT = process.env.PORT || 4000;
const MONGO = process.env.MONGO_URI || "mongodb://localhost:27017/hoteldb";
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || `http://localhost:${PORT}`;

const app = express();
const server = http.createServer(app);

// Socket.io
const { Server } = require("socket.io");
const io = new Server(server, { cors: { origin: "*" } });
app.set("io", io);

io.on("connection", (socket) => {
  console.log("Socket connected:", socket.id);
  socket.on("disconnect", () => console.log("Socket disconnected:", socket.id));
});

// Middlewares
app.use(helmet());
app.use(express.json());
app.use(cors({ origin: FRONTEND_ORIGIN }));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/bookings", bookingRoutes);

// Serve frontend static files
app.use("/", express.static(path.join(__dirname, "../../frontend")));
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "../../frontend/index.html")));

async function start(){
  await connect(MONGO);

  // seed some rooms if none
  const Room = require("./models/Room");
  const count = await Room.countDocuments();
  if (count === 0) {
    await Room.create([
      { number: "101", type: "Standard", price: 2500, description: "Cozy single room", image: "C:\Users\Raghav\OneDrive\Desktop\hotel-booking\frontend\room101.jpg" },
      { number: "102", type: "Deluxe", price: 4000, description: "Deluxe with nice view" },
      { number: "201", type: "Suite", price: 8000, description: "Family suite" }
    ]);
    console.log("Seeded rooms");
  }

  server.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

start();
