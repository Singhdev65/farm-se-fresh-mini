const Address = require("../models/Address");
const jwt = require("jsonwebtoken");

const getUserFromToken = (req) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return null;
    return jwt.verify(header.split(" ")[1], process.env.JWT_SECRET || "farmfresh_jwt_secret_2024");
  } catch { return null; }
};

exports.getAddresses = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });
    const addresses = await Address.find({ user: decoded.id }).sort({ isDefault: -1, createdAt: -1 });
    res.json(addresses);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.addAddress = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const { isDefault, ...data } = req.body;

    // If new default, unset old defaults
    if (isDefault) {
      await Address.updateMany({ user: decoded.id }, { isDefault: false });
    }

    const address = await Address.create({ ...data, user: decoded.id, isDefault: !!isDefault });
    res.status(201).json(address);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateAddress = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });

    const { isDefault, ...data } = req.body;

    if (isDefault) {
      await Address.updateMany({ user: decoded.id }, { isDefault: false });
    }

    const address = await Address.findOneAndUpdate(
      { _id: req.params.id, user: decoded.id },
      { ...data, isDefault: !!isDefault },
      { returnDocument: "after" }
    );
    if (!address) return res.status(404).json({ message: "Address not found" });
    res.json(address);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteAddress = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });
    await Address.findOneAndDelete({ _id: req.params.id, user: decoded.id });
    res.json({ message: "Address deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.setDefault = async (req, res) => {
  try {
    const decoded = getUserFromToken(req);
    if (!decoded) return res.status(401).json({ message: "Unauthorized" });
    await Address.updateMany({ user: decoded.id }, { isDefault: false });
    const address = await Address.findOneAndUpdate(
      { _id: req.params.id, user: decoded.id },
      { isDefault: true },
      { returnDocument: "after" }
    );
    res.json(address);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
