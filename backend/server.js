require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const kafka = require("./kafka/kafkaClient");
const { createTopics } = require("./kafka/admin");
const Order = require("./models/Order");

const app = express();
const server = http.createServer(app);

// ─── Socket.io Setup ──────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173", // React Vite default port
    methods: ["GET", "POST"],
  },
});

// Export io so consumers can use it to emit real-time updates
module.exports.io = io;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ─── Kafka Producer ───────────────────────────────────────────────────────────
let producer;

async function initProducer() {
  producer = kafka.producer();
  await producer.connect();
  console.log("✅ Kafka Producer connected");
}

// ─── MongoDB Connection ───────────────────────────────────────────────────────
async function connectDB() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("✅ MongoDB connected");
}

// ─── Socket.io Events ─────────────────────────────────────────────────────────
io.on("connection", (socket) => {
  console.log(`🔌 Client connected: ${socket.id}`);
  socket.on("disconnect", () => {
    console.log(`🔌 Client disconnected: ${socket.id}`);
  });
});

// ─── REST Routes ──────────────────────────────────────────────────────────────

// GET all orders (for initial load on frontend)
app.get("/api/orders", async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).limit(20);
    res.json({ success: true, orders });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET single order
app.get("/api/orders/:orderId", async (req, res) => {
  try {
    const order = await Order.findOne({ orderId: req.params.orderId });
    if (!order) return res.status(404).json({ success: false, error: "Order not found" });
    res.json({ success: true, order });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/orders — Place a new order → Produces to Kafka
app.post("/api/orders", async (req, res) => {
  try {
    const { customerName, customerEmail, items, deliveryAddress } = req.body;

    if (!customerName || !customerEmail || !items?.length || !deliveryAddress) {
      return res.status(400).json({ success: false, error: "Missing required fields" });
    }

    const orderId = `ORD-${uuidv4().slice(0, 8).toUpperCase()}`;
    const totalAmount = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    // Build the event payload
    const orderEvent = {
      eventType: "ORDER_PLACED",
      orderId,
      customerName,
      customerEmail,
      items,
      totalAmount,
      deliveryAddress,
      status: "PLACED",
      timestamp: new Date().toISOString(),
    };

    // 🚀 PRODUCE to Kafka — key is orderId so same order always goes to same partition
    await producer.send({
      topic: "orders",
      messages: [
        {
          key: orderId,                          // Partition key — ensures order of messages per order
          value: JSON.stringify(orderEvent),     // Message payload as JSON string
        },
      ],
    });

    console.log(`📤 Produced ORDER_PLACED event for ${orderId} to Kafka`);

    res.status(201).json({
      success: true,
      message: "Order placed successfully! Processing via Kafka...",
      orderId,
    });
  } catch (err) {
    console.error("Error placing order:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/orders/:orderId/status — Update order status → Produces to Kafka
app.post("/api/orders/:orderId/status", async (req, res) => {
  try {
    const { status } = req.body;
    const { orderId } = req.params;

    const validStatuses = ["CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, error: "Invalid status" });
    }

    const statusMessages = {
      CONFIRMED: "Your order has been confirmed by the restaurant!",
      PREPARING: "The kitchen is preparing your order 👨‍🍳",
      OUT_FOR_DELIVERY: "Your order is on the way! 🛵",
      DELIVERED: "Order delivered! Enjoy your meal 🎉",
      CANCELLED: "Your order has been cancelled.",
    };

    const statusEvent = {
      eventType: "ORDER_STATUS_UPDATE",
      orderId,
      status,
      message: statusMessages[status],
      timestamp: new Date().toISOString(),
    };

    // 🚀 PRODUCE status update to Kafka
    await producer.send({
      topic: "order-status-updates",
      messages: [
        {
          key: orderId,
          value: JSON.stringify(statusEvent),
        },
      ],
    });

    console.log(`📤 Produced ORDER_STATUS_UPDATE (${status}) for ${orderId}`);

    res.json({
      success: true,
      message: `Status update sent to Kafka: ${status}`,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ─── Startup ──────────────────────────────────────────────────────────────────
async function start() {
  try {
    await connectDB();
    await createTopics();
    await initProducer();

    const PORT = process.env.PORT || 5000;
    server.listen(PORT, () => {
      console.log(`\n🚀 Server running on http://localhost:${PORT}`);
      console.log(`📡 Socket.io ready for real-time connections`);
      console.log(`\n📋 Available Routes:`);
      console.log(`   GET  /api/orders`);
      console.log(`   POST /api/orders`);
      console.log(`   GET  /api/orders/:orderId`);
      console.log(`   POST /api/orders/:orderId/status`);
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
}

start();
