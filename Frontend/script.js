let map;
let emergencyContacts = [];

// ✅ Backend base URL
const BASE_URL = "http://localhost:3000";

// ---------------- LOGIN ----------------
async function login() {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value.trim();
  const errorMsg = document.getElementById("login-error");

  if (!email || !password) {
    errorMsg.innerText = "⚠️ Please enter email and password.";
    return;
  }

  try {
    const res = await fetch(`${BASE_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();

    if (!res.ok) {
      errorMsg.innerText = data.msg || "❌ Login failed.";
      return;
    }

    // Save JWT token
    localStorage.setItem("token", data.token);
    errorMsg.innerText = "";

    // Show main app after login
    document.getElementById("login-container").style.display = "none";
    document.getElementById("signup-container").style.display = "none"; // hide signup if visible
    document.getElementById("app-container").style.display = "block";

    // Initialize map
    initMap();

  } catch (err) {
    console.error(err);
    errorMsg.innerText = "❌ Network error. Check backend connection.";
  }
}

// ---------------- SIGNUP ----------------
async function signup() {
  const email = document.getElementById("signup-email").value.trim();
  const password = document.getElementById("signup-password").value.trim();
  const msg = document.getElementById("signup-msg");

  if (!email || !password) {
    msg.style.color = "red";
    msg.innerText = "⚠️ Please enter email and password.";
    return;
  }

  try {
    const res = await fetch(`${BASE_URL}/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();

    if (!res.ok) {
      msg.style.color = "red";
      msg.innerText = data.msg || "❌ Signup failed.";
      return;
    }

    msg.style.color = "green";
    msg.innerText = "✅ Signup successful! Logging you in...";

    // Optional: Auto login after signup
    const loginRes = await fetch(`${BASE_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const loginData = await loginRes.json();

    if (!loginRes.ok) {
      msg.style.color = "red";
      msg.innerText = loginData.msg || "❌ Login failed after signup.";
      return;
    }

    // Save JWT token
    localStorage.setItem("token", loginData.token);

    // Show main app
    document.getElementById("login-container").style.display = "none";
    document.getElementById("signup-container").style.display = "none";
    document.getElementById("app-container").style.display = "block";

    // Initialize map
    initMap();

  } catch (err) {
    console.error(err);
    msg.style.color = "red";
    msg.innerText = "❌ Failed to connect to backend.";
  }
}

// ---------------- MAP INITIALIZATION ----------------
function initMap() {
  map = L.map("map", { attributionControl: false }).setView([8.7139, 77.7567], 13);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(map);
  L.marker([8.7139, 77.7567]).addTo(map)
    .bindPopup("📍 Tirunelveli - SHEild Active")
    .openPopup();
}

// ---------------- EMERGENCY CONTACTS ----------------
function saveContact() {
  const newContact = document.getElementById("emergencyContact").value.trim();
  if (!newContact) return alert("Please enter a valid contact.");

  if (emergencyContacts.length >= 2) return alert("⚠️ Maximum of 2 emergency contacts allowed.");

  emergencyContacts.push(newContact);
  localStorage.setItem("emergencyContacts", JSON.stringify(emergencyContacts));

  document.getElementById("saved-message").innerText =
    "✅ Saved contacts: " + emergencyContacts.join(", ");
  document.getElementById("emergencyContact").value = "";
}

function panic() {
  const stored = localStorage.getItem("emergencyContacts");
  if (!stored || JSON.parse(stored).length === 0) {
    return alert("⚠️ No emergency contacts saved!");
  }

  emergencyContacts = JSON.parse(stored);

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(pos => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const mapsLink = `https://maps.google.com/?q=${lat},${lon}`;
      alert(`🚨 Panic! Location: ${mapsLink} | Calling ${emergencyContacts[0]}`);
      window.location.href = `tel:${emergencyContacts[0]}`;
    }, () => {
      alert("🚨 Panic! Calling emergency contact without location.");
      window.location.href = `tel:${emergencyContacts[0]}`;
    });
  } else {
    alert("🚨 Panic! Geolocation not supported.");
    window.location.href = `tel:${emergencyContacts[0]}`;
  }
}
