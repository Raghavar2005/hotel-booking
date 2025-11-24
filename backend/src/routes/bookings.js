const express = require("express");
const router = express.Router();
const Booking = require("../models/Booking");
const Room = require("../models/Room");
const auth = require("../middlewares/auth");
const { nightsBetween } = require("../utils/calc");

// list all bookings (protected)
router.get("/", auth, async (req, res) => {
  const bookings = await Booking.find().populate("room").sort({ createdAt: -1 });
  res.json(bookings);
});

// availability check (public)
router.get("/check", async (req, res) => {
  const { roomId, checkIn, checkOut } = req.query;
  if (!roomId || !checkIn || !checkOut) return res.status(400).json({ message: "Missing params" });

  const conflict = await Booking.findOne({
    room: roomId,
    status: "booked",
    checkIn: { $lt: new Date(checkOut) },
    checkOut: { $gt: new Date(checkIn) }
  });
  res.json({ available: !conflict });
});

// create booking (protected)
router.post("/", auth, async (req, res) => {
  try {
    const { guestName, guestEmail, roomId, checkIn, checkOut } = req.body;
    const room = await Room.findById(roomId);
    if (!room) return res.status(404).json({ message: "Room not found" });

    // check availability
    const conflict = await Booking.findOne({
      room: roomId,
      status: "booked",
      checkIn: { $lt: new Date(checkOut) },
      checkOut: { $gt: new Date(checkIn) }
    });
    if (conflict) return res.status(400).json({ message: "Room not available for chosen dates" });

    const nights = nightsBetween(checkIn, checkOut);
    const totalPrice = nights * room.price;

    const booking = await Booking.create({
      guestName,
      guestEmail,
      room: roomId,
      user: req.user._id,
      checkIn: new Date(checkIn),
      checkOut: new Date(checkOut),
      totalPrice
    });

    // Notify via socket.io (if available)
    if (req.app && req.app.get("io")) {
      req.app.get("io").emit("new-booking", { id: booking._id, guestName, roomNumber: room.number });
    }

    res.status(201).json(await booking.populate("room"));
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// update booking (protected)
router.put("/:id", auth, async (req, res) => {
  try {
    const allowed = ["checkIn","checkOut","status","guestName","guestEmail"];
    const data = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) data[k] = req.body[k]; });
    if (data.checkIn) data.checkIn = new Date(data.checkIn);
    if (data.checkOut) data.checkOut = new Date(data.checkOut);

    const booking = await Booking.findByIdAndUpdate(req.params.id, data, { new: true }).populate("room");
    if (!booking) return res.status(404).json({ message: "Booking not found" });
    res.json(booking);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// cancel booking (protected)
router.delete("/:id", auth, async (req, res) => {
  const b = await Booking.findById(req.params.id);
  if (!b) return res.status(404).json({ message: "Booking not found" });
  b.status = "cancelled";
  await b.save();
  res.json({ ok: true });
});

module.exports = router;
