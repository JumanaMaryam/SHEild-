// server.js
require('dotenv').config();
const express = require("express");
const twilio = require("twilio");
const cors = require("cors");

const app = express();
app.use(express.json());
app.use(cors());
const db = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  
});
db.connect((err) => {
  if (err) {
    console.error("MySQL connection error:", err);
    return;
  }
  console.log("Connected to MySQL database");
});
// Twilio credentials (replace with yours)
const accountSid = process.env.TWILIO_SID;
const authToken = process.env.TWILIO_AUTH;

const client = new twilio(accountSid, authToken);

const TWILIO_PHONE = "+18578558172"; // E.164 format like +1415XXXXXXX

// Panic endpoint (sends SMS to all contacts)
app.post("/panic", async (req, res) => {
  try {
    const { contacts, lat, lon } = req.body;

    if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
      return res.status(400).json({ error: "No contacts provided" });
    }

    const mapsLink = `https://maps.google.com/?q=${lat},${lon}`;
    const message = `🚨 Emergency! Check location: ${mapsLink}`;

for (let number of contacts) {
  console.log("📨 Sending SMS to:", number);
  const msg = await client.messages.create({
    body: message,
    from: TWILIO_PHONE,
    to: number
  });
  console.log("✅ Message SID:", msg.sid);
}


    res.json({ success: true });
  } catch (err) {
    console.error("❌ Error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Root check
app.get("/", (req, res) => res.send("✅ SMS backend is running"));
app.post("/signup", (req, res) => {
  const { email, password } = req.body;
  console.log("🧾 Signup request received:", email, password);

  // For now, just send a success response (you can later hook it to DB)
  res.json({ msg: "Signup successful", email });
});
// Add this below your /signup route in backend/server.js
app.post("/login", (req, res) => {
  const { email, password } = req.body;
  console.log("🧾 Login request received:", email, password);

  // TODO: Check against database. For now, just a dummy success
  if (!email || !password) return res.status(400).json({ msg: "Missing fields" });

  // Temporary: let any email/password pass
  res.json({ msg: "Login successful", token: "dummy-token" });
});

app.listen(3000, () => console.log("✅ Backend running on port 3000"));
