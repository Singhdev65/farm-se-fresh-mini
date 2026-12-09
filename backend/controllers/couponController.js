// Admin coupon management.
const mongoose = require("mongoose");
const { z } = require("zod");
const Coupon = require("../models/Coupon");

const fields = {
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, "must be 3 to 30 letters, numbers, - or _"),
  discountType: z.enum(["percentage", "fixed"]),
  discountValue: z.coerce.number().positive("must be more than 0"),
  minPurchase: z.coerce.number().min(0),
  maxDiscount: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.coerce.number().positive().optional()),
  expiryDate: z.coerce.date(),
  isActive: z.boolean(),
  usageLimit: z.coerce.number().int().min(1),
};
const createSchema = z.object(fields).partial().required({ code: true, discountType: true, discountValue: true, expiryDate: true }).strict();
const updateSchema = z.object(fields).partial().strict();

const check = (schema, body) => {
  const r = schema.safeParse(body);
  if (!r.success) {
    const err = new Error(r.error.issues.map((i) => `${i.path.join(".")} ${i.message}`.trim()).join("; "));
    err.status = 400;
    throw err;
  }
  if (r.data.discountType === "percentage" && r.data.discountValue > 100) {
    const err = new Error("discountValue must be 100 or less for a percentage coupon");
    err.status = 400;
    throw err;
  }
  return r.data;
};

const send = (res, err) => {
  if (err.status && err.status < 500) return res.status(err.status).json({ message: err.message });
  if (err.code === 11000) return res.status(409).json({ message: "A coupon with that code already exists" });
  console.error(err);
  res.status(500).json({ message: "Something went wrong. Please try again." });
};

exports.list = async (req, res) => {
  try {
    res.json(await Coupon.find().sort({ createdAt: -1 }).limit(500).lean());
  } catch (err) {
    send(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    res.status(201).json(await Coupon.create(check(createSchema, req.body)));
  } catch (err) {
    send(res, err);
  }
};

exports.update = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ message: "Coupon not found" });
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) return res.status(404).json({ message: "Coupon not found" });
    const data = check(updateSchema, { discountType: coupon.discountType, ...req.body });
    if (!("maxDiscount" in req.body)) delete data.maxDiscount;
    Object.assign(coupon, data);
    if ("maxDiscount" in req.body && data.maxDiscount === undefined) coupon.maxDiscount = undefined;
    await coupon.save();
    res.json(coupon);
  } catch (err) {
    send(res, err);
  }
};

// Coupons that were used are only switched off, so past orders still make sense.
exports.remove = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ message: "Coupon not found" });
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) return res.status(404).json({ message: "Coupon not found" });
    if (coupon.usedCount > 0) {
      coupon.isActive = false;
      await coupon.save();
      return res.json({ message: "Coupon has been used, so it was switched off instead of deleted", coupon });
    }
    await coupon.deleteOne();
    res.json({ message: "Coupon deleted" });
  } catch (err) {
    send(res, err);
  }
};
