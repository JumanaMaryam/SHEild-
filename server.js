require('dotenv').config();
const express = require("express");
const twilio = require("twilio");
const cors = require("cors");
const mysql = require("mysql2");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
app.use(express.json());
app.use(cors());

// ---------------- Twilio Setup ----------------
const client = new twilio(process.env.TWILIO_SID, process.env.TWILIO_AUTH);
const TWILIO_PHONE = process.env.TWILIO_PHONE;

// ---------------- Database Setup ----------------
const db = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
});

db.connect((err) => {
  if (err) {
    console.error("MySQL connection error:", err);
    process.exit(1); // Stop server if DB fails
  }
  console.log("✅ Connected to MySQL database");
});

// ---------------- JWT Setup ----------------
const jwtSecret = process.env.JWT_SECRET;

// ---------------- Utility ----------------
function generateToken(user) {
  return jwt.sign({ id: user.id, email: user.email }, jwtSecret, { expiresIn: "1h" });
}

// ---------------- Root ----------------
app.get("/", (req, res) => res.send("✅ Backend running"));

// ---------------- Signup Route ----------------
app.post("/signup", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ msg: "Email & password required" });

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const query = "INSERT INTO users (email, password_hash) VALUES (?, ?)";
    db.query(query, [email, hashedPassword], (err, results) => {
      if (err) {
        if (err.code === "ER_DUP_ENTRY") return res.status(400).json({ msg: "Email already registered" });
        return res.status(500).json({ msg: "Database error", error: err });
      }
      res.json({ msg: "Signup successful", email });
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
});

// ---------------- Login Route ----------------
app.post("/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ msg: "Email & password required" });

  db.query("SELECT * FROM users WHERE email = ?", [email], async (err, results) => {
    if (err) return res.status(500).json({ msg: "DB error", error: err });
    if (results.length === 0) return res.status(400).json({ msg: "Invalid email or password" });

    const user = results[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) return res.status(400).json({ msg: "Invalid email or password" });

    const token = generateToken(user);
    res.json({ msg: "Login successful", token });
  });
});

// ---------------- Panic Route ----------------
app.post("/panic", async (req, res) => {
  try {
    const { contacts, lat, lon } = req.body;
    if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
      return res.status(400).json({ error: "No contacts provided" });
    }

    const mapsLink = `https://maps.google.com/?q=${lat},${lon}`;
    const message = `🚨 Emergency! Check location: ${mapsLink}`;

    for (let number of contacts) {
      const msg = await client.messages.create({
        body: message,
        from: TWILIO_PHONE,
        to: number
      });
      console.log(`✅ SMS sent to ${number}, SID: ${msg.sid}`);
    }

    res.json({ success: true });
  } catch (err) {
    console.error("❌ Error in panic route:", err);
    res.status(500).json({ error: err.message });
  }
});

// ---------------- Start Server ----------------
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ Backend running on port ${PORT}`));
