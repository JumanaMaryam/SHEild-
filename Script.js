let map;
let currentMarker = null;
let destinationMarker = null;
let emergencyContacts = [];

// ---------------------- AUTH ----------------------

// Show Login form
function showLogin() {
  document.getElementById("login-form").style.display = "block";
  document.getElementById("signup-form").style.display = "none";
}

// Show Signup form
function showSignup() {
  document.getElementById("login-form").style.display = "none";
  document.getElementById("signup-form").style.display = "block";
}

// Login function
async function login() {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value.trim();
  const errorMsg = document.getElementById("login-error");

  if (!email || !password) {
    errorMsg.innerText = "⚠️ Please enter email and password.";
    return;
  }

  try {
    const res = await fetch("http://localhost:3000/login", {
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

    // Hide auth forms, show app
    document.getElementById("auth-container").style.display = "none";
    document.getElementById("app-container").style.display = "block";

    // Initialize map
    initMap();
  } catch (err) {
    console.error(err);
    errorMsg.innerText = "❌ Network error.";
  }
}

// Signup function
async function signup() {
  const email = document.getElementById("signup-email").value.trim();
  const password = document.getElementById("signup-password").value.trim();
  const errorMsg = document.getElementById("signup-error");

  if (!email || !password) {
    errorMsg.innerText = "⚠️ Please enter email and password.";
    return;
  }

  try {
    const res = await fetch("http://localhost:3000/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();

    if (!res.ok) {
      errorMsg.innerText = data.msg || "❌ Signup failed.";
      return;
    }

    alert("✅ Signup successful! Please login.");
    showLogin();
  } catch (err) {
    console.error(err);
    errorMsg.innerText = "❌ Failed to connect to backend.";
  }
}

// ---------------------- MAP ----------------------
function initMap() {
  map = L.map('map', { attributionControl: false }).setView([9.512, 77.633], 13);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png')
    .addTo(map);

  L.marker([9.512, 77.633]).addTo(map)
    .bindPopup('📍 Srivilliputhur')
    .openPopup();
}

// Locate current user
function locateMe() {
  if (!navigator.geolocation) {
    alert("⚠️ Geolocation not supported.");
    return;
  }

  navigator.geolocation.getCurrentPosition(pos => {
    const lat = pos.coords.latitude;
    const lon = pos.coords.longitude;

    if (!map) initMap();
    map.setView([lat, lon], 14);

    if (currentMarker) map.removeLayer(currentMarker);
    currentMarker = L.marker([lat, lon]).addTo(map)
      .bindPopup("📍 You are here")
      .openPopup();
  }, () => alert("⚠️ Unable to get your location."));
}

// ---------------------- EMERGENCY CONTACTS ----------------------
function saveContact() {
  const newContact = document.getElementById("emergencyContact").value.trim();
  if (!newContact) {
    alert("Please enter a valid contact.");
    return;
  }

  if (emergencyContacts.length >= 2) {
    alert("⚠️ Maximum of 2 emergency contacts allowed.");
    return;
  }

  emergencyContacts.push(newContact);
  localStorage.setItem("emergencyContacts", JSON.stringify(emergencyContacts));

  document.getElementById("saved-message").innerText =
    "✅ Saved contacts: " + emergencyContacts.join(", ");
  document.getElementById("emergencyContact").value = "";
}

// ---------------------- PANIC BUTTON ----------------------
function panic() {
  const stored = localStorage.getItem("emergencyContacts");
  if (!stored) return alert("⚠️ No emergency contacts saved!");

  emergencyContacts = JSON.parse(stored);
  if (!emergencyContacts.length) return alert("⚠️ No emergency contacts saved!");

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(pos => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const mapsLink = `https://maps.google.com/?q=${lat},${lon}`;
      alert(`🚨 Calling ${emergencyContacts[0]} with location: ${mapsLink}`);
      window.location.href = `tel:${emergencyContacts[0]}`;
    }, () => {
      alert("🚨 Panic Alert! Calling emergency contact without location.");
      window.location.href = `tel:${emergencyContacts[0]}`;
    });
  } else {
    alert("🚨 Panic Alert! Geolocation not supported.");
    window.location.href = `tel:${emergencyContacts[0]}`;
  }
}

// ---------------------- SAFE ROUTE ----------------------
async function calculateSafeRoute() {
  const fromPlace = document.getElementById("from").value.trim();
  const destination = document.getElementById("destination").value.trim();

  if (!fromPlace || !destination) {
    alert("⚠️ Please enter both From and To locations.");
    return;
  }

  if (!map) initMap();

  if (currentMarker) map.removeLayer(currentMarker);
  if (destinationMarker) map.removeLayer(destinationMarker);
  if (window.safeRouteLine) map.removeLayer(window.safeRouteLine);

  // Geocode from
  const geoResFrom = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${fromPlace}, Srivilliputhur`);
  const geoDataFrom = await geoResFrom.json();
  if (!geoDataFrom.length) return alert("⚠️ Starting place not found!");
  const startLat = parseFloat(geoDataFrom[0].lat);
  const startLon = parseFloat(geoDataFrom[0].lon);

  // Geocode destination
  const geoResTo = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${destination}, Srivilliputhur`);
  const geoDataTo = await geoResTo.json();
  if (!geoDataTo.length) return alert("⚠️ Destination not found!");
  const destLat = parseFloat(geoDataTo[0].lat);
  const destLon = parseFloat(geoDataTo[0].lon);

  currentMarker = L.marker([startLat, startLon]).addTo(map)
    .bindPopup(`📍 From: ${fromPlace}`).openPopup();

  destinationMarker = L.marker([destLat, destLon]).addTo(map)
    .bindPopup(`🎯 To: ${destination}`).openPopup();

  // Fetch route
  const osrmURL = `https://router.project-osrm.org/route/v1/driving/${startLon},${startLat};${destLon},${destLat}?overview=full&geometries=geojson`;
  const routeRes = await fetch(osrmURL);
  const routeData = await routeRes.json();

  if (!routeData.routes || !routeData.routes.length) return alert("⚠️ No route found!");

  const coords = routeData.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
  window.safeRouteLine = L.polyline(coords, { color: 'blue', weight: 5 }).addTo(map);
  map.fitBounds(window.safeRouteLine.getBounds());

  alert("Route shown successfully!");
}
