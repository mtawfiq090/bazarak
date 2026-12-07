const express = require("express");
const Kavenegar = require("kavenegar");
const crypto = require("crypto");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const otpStore = new Map();

const api = Kavenegar.KavenegarApi({
  apikey: process.env.KAVENEGAR_API_KEY
});

function sendOTP(phone, code) {
  return new Promise((resolve, reject) => {
    api.VerifyLookup({
      receptor: phone,
      token: code,
      template: process.env.KAVENEGAR_TEMPLATE
    }, (response, status) => {
      if (status === 200) resolve(response);
      else reject(new Error("SMS sending failed"));
    });
  });
}

app.get("/", (req, res) => {
  res.send("Bazarak API is running");
});

app.post("/send-otp", async (req, res) => {
  try {
    const phone = String(req.body.phone || "").trim();

    if (!/^09\d{9}$/.test(phone)) {
      return res.status(400).json({ error: "Invalid phone number" });
    }

    const code = crypto.randomInt(100000, 1000000).toString();

    await sendOTP(phone, code);

    otpStore.set(phone, {
      code,
      expires: Date.now() + 120000
    });

    res.json({ message: "Verification code sent" });
  } catch (error) {
    res.status(500).json({ error: "Failed to send SMS" });
  }
});

app.post("/verify-otp", (req, res) => {
  const phone = String(req.body.phone || "").trim();
  const code = String(req.body.code || "").trim();
  const saved = otpStore.get(phone);

  if (!saved || saved.expires < Date.now()) {
    otpStore.delete(phone);
    return res.status(400).json({ error: "Code expired" });
  }

  if (saved.code !== code) {
    return res.status(400).json({ error: "Invalid verification code" });
  }

  otpStore.delete(phone);
  res.json({ verified: true, message: "Phone number verified" });
});

app.listen(PORT, () => {
  console.log("Bazarak API started successfully");
});
