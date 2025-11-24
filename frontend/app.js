// frontend/app.js
// Updated to support specific image filenames:
// 101 => room101.jpg
// 102 => room102.webp
// 201 => room201.jpg

const API = "/api";
let token = localStorage.getItem("hb_token") || null;

// Toast helper
function showToast(message, duration = 3000) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove("hidden");
  setTimeout(() => toast.classList.add("hidden"), duration);
}

// Lightweight fetch wrapper with JSON handling + token
async function doFetch(path, opts = {}) {
  opts.headers = opts.headers || {};
  if (token) opts.headers["Authorization"] = "Bearer " + token;
  if (opts.body && typeof opts.body === "object") {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(path, opts);
  const text = await res.text();
  try { return text ? JSON.parse(text) : null; } catch { return text; }
}

/* ----------------- UI helpers ----------------- */

function showSection(id) {
  ["roomsSection","formSection","bookingsSection","loginSection"].forEach(s => {
    const el = document.getElementById(s);
    if (!el) return;
    el.classList.toggle("hidden", s !== id);
  });
}

function refreshAuthUI(){
  const block = document.getElementById("authBlock");
  if (!block) return;
  block.innerHTML = "";
  if (token) {
    const btn = document.createElement("button");
    btn.className = "auth-pill";
    btn.textContent = "Logout";
    btn.onclick = () => { token = null; localStorage.removeItem("hb_token"); showToast("Logged out"); refreshAuthUI(); showSection("roomsSection"); };
    block.appendChild(btn);
  } else {
    const btn = document.createElement("button");
    btn.className = "auth-pill";
    btn.textContent = "Login / Register";
    btn.onclick = () => showSection("loginSection");
    block.appendChild(btn);
  }
}

/* ----------------- Rooms rendering (IMAGE UPDATED) ----------------- */

async function loadRooms(){
  try {
    const rooms = await doFetch(API + "/rooms");
    const container = document.getElementById("roomsSection");
    container.innerHTML = "";

    // MAP room number → correct image filename
    const roomImages = {
      101: "/images/room101.jpg",
      102: "/images/room102.webp",
      201: "/images/room201.jpg"
    };

    rooms.forEach(r => {
      const card = document.createElement("div");
      card.className = "room card";

      // get correct image using roomImages mapping
      const imgUrl =
        roomImages[r.number] ??
        r.image ??
        "/images/placeholder.jpg";

      card.innerHTML = `
        <div>
          <h3>Room ${r.number} <small style="color:#94a3b8">· ${r.type}</small></h3>
          <p>${r.description || ""}</p>

          <!-- IMAGE inserted below description -->
          <img src="${imgUrl}" alt="Room ${r.number}" class="room-image"
               onerror="this.onerror=null;this.src='/images/placeholder.jpg'"/>

          <div class="price" style="margin-top:10px">₹${Math.round(r.price)}</div>
        </div>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button class="btn js-book" data-id="${r._id}">Book</button>
          <button class="btn ghost js-check" data-id="${r._id}">Check</button>
        </div>
      `;

      container.appendChild(card);
    });

    // attach listeners
    container.querySelectorAll(".js-book").forEach(b => {
      b.onclick = (e) => {
        document.getElementById("roomSelect").value = e.currentTarget.dataset.id;
        showSection("formSection");
      };
    });

    container.querySelectorAll(".js-check").forEach(b => {
      b.onclick = async (e) => {
        const id = e.currentTarget.dataset.id;
        const ci = prompt("Check-in (YYYY-MM-DDTHH:MM)");
        if (!ci) return;
        const co = prompt("Check-out (YYYY-MM-DDTHH:MM)");
        if (!co) return;
        try {
          const res = await doFetch(`${API}/bookings/check?roomId=${id}&checkIn=${encodeURIComponent(ci)}&checkOut=${encodeURIComponent(co)}`);
          alert(res.available ? "Available ✅" : "Not available ❌");
        } catch(err) {
          alert("Check failed: " + (err.message || err));
        }
      };
    });

    populateRoomSelect(rooms);

  } catch(err) {
    console.error("loadRooms failed", err);
    showToast("Could not load rooms. See console.");
  }
}

/* ----------------- Booking functions ----------------- */

async function submitBooking(e){
  e?.preventDefault();
  if (!token) { showSection("loginSection"); return; }
  const payload = {
    guestName: document.getElementById("guestName").value,
    guestEmail: document.getElementById("guestEmail").value,
    roomId: document.getElementById("roomSelect").value,
    checkIn: document.getElementById("checkIn").value,
    checkOut: document.getElementById("checkOut").value
  };
  try {
    const booking = await doFetch(API + "/bookings", { method: "POST", body: payload });
    showToast("Booked! ID: " + (booking._id || booking.id || ""));
    showSection("bookingsSection");
    loadBookings();
  } catch(err) {
    showToast("Booking failed: " + (err.message || err));
    console.error(err);
  }
}

async function loadBookings(){
  if (!token) { showSection("loginSection"); return; }
  try {
    const list = await doFetch(API + "/bookings");
    const el = document.getElementById("bookingsList");
    el.innerHTML = list.length ? list.map(b => `
      <div class="card" style="margin-bottom:10px;padding:10px;">
        <div style="display:flex;justify-content:space-between;">
          <div>
            <strong>${b.guestName}</strong> — ${b.guestEmail}
            <div>Room: ${b.room.number} | ₹${Math.round(b.totalPrice)} | ${new Date(b.checkIn).toLocaleString()} → ${new Date(b.checkOut).toLocaleString()}</div>
          </div>
          <div>
            <button class="btn ghost js-cancel" data-id="${b._id}">Cancel</button>
          </div>
        </div>
      </div>
    `).join("") : "<p>No bookings yet.</p>";

    el.querySelectorAll(".js-cancel").forEach(btn => {
      btn.onclick = async (e) => {
        if (!confirm("Cancel booking?")) return;
        try {
          await doFetch(API + "/bookings/" + e.currentTarget.dataset.id, { method: "DELETE" });
          showToast("Cancelled");
          loadBookings();
        } catch(err) {
          showToast("Cancel failed");
          console.error(err);
        }
      };
    });
  } catch(err) {
    showToast("Could not load bookings");
    console.error(err);
  }
}

/* ----------------- Auth ----------------- */

async function attemptLogin(){
  const email = document.getElementById("authEmail").value;
  const password = document.getElementById("authPassword").value;
  if (!email || !password) { showToast("Enter email & password"); return; }
  try {
    const res = await doFetch(API + "/auth/login", { method: "POST", body: { email, password } });
    if (res && res.token) {
      token = res.token;
      localStorage.setItem("hb_token", token);
      showToast("Logged in!");
      refreshAuthUI();
      showSection("roomsSection");
      loadRooms();
    } else {
      showToast("Login failed");
      console.error("Login response", res);
    }
  } catch(err) {
    showToast("Login failed: " + (err.message || err));
    console.error(err);
  }
}

async function attemptRegister(){
  const name = document.getElementById("authName").value;
  const email = document.getElementById("authEmail").value;
  const password = document.getElementById("authPassword").value;
  if (!name || !email || !password) { showToast("Fill name, email & password"); return; }
  try {
    const res = await doFetch(API + "/auth/register", { method: "POST", body: { name, email, password } });
    if (res && res.token) {
      token = res.token;
      localStorage.setItem("hb_token", token);
      showToast("Registered & logged in");
      refreshAuthUI();
      showSection("roomsSection");
      loadRooms();
    } else {
      showToast("Register failed");
      console.error("Register response", res);
    }
  } catch(err) {
    showToast("Register failed: " + (err.message || err));
    console.error(err);
  }
}

/* ----------------- Wiring ----------------- */

function wireUiElements(){
  document.getElementById("roomsBtn")?.addEventListener("click", () => { loadRooms(); showSection("roomsSection"); });
  document.getElementById("bookBtn")?.addEventListener("click", () => showSection("formSection"));
  document.getElementById("myBookingsBtn")?.addEventListener("click", () => { loadBookings(); showSection("bookingsSection"); });
  document.getElementById("backBtn")?.addEventListener("click", () => showSection("roomsSection"));
  document.getElementById("bookingForm")?.addEventListener("submit", submitBooking);
  document.getElementById("loginBtn")?.addEventListener("click", attemptLogin);
  document.getElementById("registerBtn")?.addEventListener("click", attemptRegister);
  refreshAuthUI();
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("year") && (document.getElementById("year").textContent = new Date().getFullYear());
  wireUiElements();
  loadRooms().catch(e => console.error("initial loadRooms failed", e));
});
