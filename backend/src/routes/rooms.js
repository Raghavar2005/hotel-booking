const express = require("express");
const router = express.Router();
const Room = require("../models/Room");
const auth = require("../middlewares/auth");

// Public: list rooms
router.get("/", async (req, res) => {
  const rooms = await Room.find().sort("number");
  res.json(rooms);
});

// Public: get single room
router.get("/:id", async (req, res) => {
  const r = await Room.findById(req.params.id);
  if (!r) return res.status(404).json({ message: "Room not found" });
  res.json(r);
});

// Protected: create room (admin/user allowed here; you can restrict by role later)
router.post("/", auth, async (req, res) => {
  const { number, type, price, description } = req.body;
  try {
    const room = await Room.create({ number, type, price, description });
    res.status(201).json(room);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Protected: update room
router.put("/:id", auth, async (req, res) => {
  const r = await Room.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!r) return res.status(404).json({ message: "Room not found" });
  res.json(r);
});

// Protected: delete room
router.delete("/:id", auth, async (req, res) => {
  const r = await Room.findByIdAndDelete(req.params.id);
  if (!r) return res.status(404).json({ message: "Room not found" });
  res.json({ ok: true });
});

module.exports = router;
