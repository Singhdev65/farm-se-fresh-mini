const jwt = require("jsonwebtoken");
const User = require("../models/User");

const JWT_SECRET = process.env.JWT_SECRET || "farmfresh_jwt_secret_2024";

exports.protect = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({ message: "You are not logged in. Please log in to get access." });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    // A 2FA temp token only lets the user submit their code, nothing else.
    if (decoded.require2FA) {
      return res.status(401).json({ message: "Two-factor verification required." });
    }
    const currentUser = await User.findById(decoded.id);

    if (!currentUser) {
      return res.status(401).json({ message: "The user belonging to this token no longer exists." });
    }

    if (currentUser.isBlocked) {
      return res.status(403).json({ message: "Your account has been blocked. Please contact support." });
    }

    req.user = currentUser;
    next();
  } catch (err) {
    res.status(401).json({ message: "Invalid token. Please log in again." });
  }
};
