const jwt = require("jsonwebtoken");
const User = require("../models/User");

const { JWT_SECRET } = require("../config/jwt");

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
    // Temporary 2FA login tokens are not access tokens.
    if (decoded.require2FA) {
      return res.status(401).json({ message: "Two-factor authentication is not complete." });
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

// Use after protect on routes that carry a user id in the URL. Only the owner
// of the resource (or an admin) may act on it.
exports.requireSelf = (param = "userId") => (req, res, next) => {
  const isOwner = req.user && req.user._id.toString() === req.params[param];
  const isAdmin = req.user && req.user.role === "admin";
  if (!isOwner && !isAdmin) {
    return res.status(403).json({ message: "You can only access your own resources." });
  }
  next();
};
