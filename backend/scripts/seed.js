const mongoose = require("mongoose");
const dotenv = require("dotenv");
const Product = require("../models/Product");
const User = require("../models/User");
const Order = require("../models/Order");
const Coupon = require("../models/Coupon");
const Category = require("../models/Category");
const { categoryKey, slugify } = require("../services/catalogService");

dotenv.config();

const MONGODB_URI = process.env.MONGO_URI || process.env.MONGODB_URI || "mongodb://localhost:27017/farm-fresh";

// Seeding deletes every product, category and coupon. Never do that to production by accident.
if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
  console.error("Refusing to seed: NODE_ENV is production and seeding deletes all products and coupons. Pass --force if you really mean it.");
  process.exit(1);
}

const products = [
  // --- FRUITS ---
  {
    name: "Alfonso Mangoes",
    price: 599,
    unit: "1 Dozen",
    category: "Fruits",
    image: "https://images.unsplash.com/photo-1553279768-865429fa0078?q=80&w=800",
    description: "The King of Mangoes. Ratnagiri Alfonso, sweet and pulpy.",
    stock: 50,
    discount: 10,
    rating: 4.8,
    numReviews: 120
  },
  {
    name: "Organic Red Apples",
    price: 180,
    unit: "1 kg",
    category: "Fruits",
    image: "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?q=80&w=800",
    description: "Crispy and sweet organic apples from Shimla.",
    stock: 200,
    discount: 5,
    rating: 4.5,
    numReviews: 45
  },
  {
    name: "Green Grapes",
    price: 120,
    unit: "500g",
    category: "Fruits",
    image: "https://images.unsplash.com/photo-1537640538966-79f369143f8f?q=80&w=800",
    description: "Seedless sweet green grapes, fresh from the vine.",
    stock: 150,
    rating: 4.2,
    numReviews: 30
  },
  {
    name: "Golden Pineapple",
    price: 85,
    unit: "1 pc",
    category: "Fruits",
    image: "https://images.unsplash.com/photo-1550258114-68bd2950ec33?q=80&w=800",
    description: "Juicy and ripe golden pineapple from Kerala.",
    stock: 80,
    rating: 4.6,
    numReviews: 22
  },

  // --- VEGETABLES ---
  {
    name: "Organic Spinach",
    price: 30,
    unit: "1 Bunch",
    category: "Vegetables",
    image: "https://images.unsplash.com/photo-1576045057995-568f588f82fb?q=80&w=800",
    description: "Freshly harvested organic spinach leaves.",
    stock: 100,
    rating: 4.7,
    numReviews: 88
  },
  {
    name: "Red Bell Pepper",
    price: 60,
    unit: "250g",
    category: "Vegetables",
    image: "https://images.unsplash.com/photo-1563513307168-a5105e9aa697?q=80&w=800",
    description: "Vibrant and crunchy red bell peppers.",
    stock: 120,
    rating: 4.4,
    numReviews: 15
  },
  {
    name: "Cherry Tomatoes",
    price: 90,
    unit: "250g",
    category: "Vegetables",
    image: "https://images.unsplash.com/photo-1592924357228-91a4daaadc39?q=80&w=800",
    description: "Sweet and tiny cherry tomatoes, perfect for salads.",
    stock: 90,
    rating: 4.8,
    numReviews: 67
  },
  {
    name: "Broccoli",
    price: 110,
    unit: "500g",
    category: "Vegetables",
    image: "https://images.unsplash.com/photo-1459411621453-7b03977f4bef?q=80&w=800",
    description: "Farm fresh broccoli heads, rich in nutrients.",
    stock: 60,
    rating: 4.3,
    numReviews: 40
  },

  // --- EXOTIC ---
  {
    name: "Dragon Fruit",
    price: 150,
    unit: "1 pc",
    category: "Exotic",
    image: "https://images.unsplash.com/photo-1527324688101-08d3a7d4dfbf?q=80&w=800",
    description: "Exotic pink dragon fruit with white flesh.",
    stock: 40,
    rating: 4.9,
    numReviews: 12
  },
  {
    name: "Avocado (Hass)",
    price: 250,
    unit: "1 pc",
    category: "Exotic",
    image: "https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?q=80&w=800",
    description: "Creamy Hass avocado, imported and perfectly ripe.",
    stock: 30,
    rating: 4.7,
    numReviews: 55
  },
  {
    name: "Blueberries",
    price: 499,
    unit: "125g Pack",
    category: "Exotic",
    image: "https://images.unsplash.com/photo-1497534446932-c946e7316a05?q=80&w=800",
    description: "Sweet and tangy fresh blueberries from Peru.",
    stock: 25,
    discount: 15,
    rating: 4.9,
    numReviews: 95
  },

  // --- DAIRY ---
  {
    name: "A2 Desi Cow Milk",
    price: 95,
    unit: "1 Litre",
    category: "Dairy",
    image: "https://images.unsplash.com/photo-1563636619-e910ef2a844b?q=80&w=800",
    description: "Pure A2 milk from grass-fed desi cows.",
    stock: 100,
    rating: 4.8,
    numReviews: 210
  },
  {
    name: "Organic Butter",
    price: 240,
    unit: "200g",
    category: "Dairy",
    image: "https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?q=80&w=800",
    description: "Hand-churned unsalted organic butter.",
    stock: 45,
    rating: 4.6,
    numReviews: 34
  }
];

const coupons = [
  {
    code: "WELCOME50",
    discountType: "percentage",
    discountValue: 50,
    minPurchase: 500,
    maxDiscount: 200,
    expiryDate: new Date("2026-12-31"),
    isActive: true
  },
  {
    code: "FRESH10",
    discountType: "fixed",
    discountValue: 100,
    minPurchase: 1000,
    expiryDate: new Date("2026-12-31"),
    isActive: true
  }
];

const seedDB = async () => {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log("Connected to MongoDB for seeding...");

    // Clear existing products and coupons
    await Product.deleteMany({});
    await Coupon.deleteMany({});
    console.log("Cleared old data.");

    // Flash Sale mock: Make Blueberries a flash sale item
    const blueberryIdx = products.findIndex(p => p.name === "Blueberries");
    if (blueberryIdx !== -1) {
      products[blueberryIdx].flashSale = {
        isActive: true,
        discountPrice: 399,
        startTime: new Date(),
        endTime: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours from now
      };
    }

    const categoryNames = [...new Set(products.map((p) => p.category))];
    await Category.deleteMany({});
    await Category.insertMany(
      categoryNames.map((name, i) => ({ name, key: categoryKey(name), slug: slugify(name), sortOrder: i }))
    );
    console.log(`Inserted ${categoryNames.length} categories.`);

    products.forEach((p, i) => {
      p.sku = p.sku || `SKU-${String(i + 1).padStart(4, "0")}`;
    });
    await Product.insertMany(products);
    console.log(`Inserted ${products.length} products.`);

    await Coupon.insertMany(coupons);
    console.log(`Inserted ${coupons.length} coupons.`);

    console.log("Seeding complete! 🌿");
    process.exit();
  } catch (err) {
    console.error("Seeding failed:", err);
    process.exit(1);
  }
};

seedDB();
