function nightsBetween(checkIn, checkOut) {
  const ms = new Date(checkOut) - new Date(checkIn);
  const days = Math.ceil(ms / (1000*60*60*24));
  return days > 0 ? days : 1;
}

module.exports = { nightsBetween };
