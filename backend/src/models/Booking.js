const mongoose = require("mongoose");

const BookingSchema = new mongoose.Schema({
  guestName: { type: String, required: true },
  guestEmail: { type: String, required: true },
  room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // optional owner
  checkIn: { type: Date, required: true },
  checkOut: { type: Date, required: true },
  totalPrice: { type: Number, required: true },
  status: { type: String, enum: ["booked","cancelled"], default: "booked" }
}, { timestamps: true });

module.exports = mongoose.model("Booking", BookingSchema);
