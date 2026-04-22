/**
 * ORDER CONSUMER — Consumer Group: "order-service"
 *
 * Listens to TWO topics:
 *   1. "orders"                → Saves new orders to MongoDB
 *   2. "order-status-updates"  → Updates order status in MongoDB
 *
 * After every DB operation, emits a Socket.io event to the frontend.
 *
 * This runs as a SEPARATE PROCESS from server.js:
 *   npm run consumer:order
 */

require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const { Server } = require("socket.io");
const http = require("http");
const kafka = require("../kafka/kafkaClient");
const Order = require("../models/Order");

// ─── Mini HTTP server just to host Socket.io from the consumer ───────────────
// The consumer needs its own socket.io connection to emit to the frontend.
// In production you'd use Redis adapter to share socket state. For this demo,
// we use a shared socket.io server on port 5001.
const app = require("express")();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "http://localhost:5173" },
});

io.on("connection", (socket) => {
  console.log(`🔌 [OrderConsumer] Frontend connected: ${socket.id}`);
});

server.listen(5001, () => {
  console.log("🔌 [OrderConsumer] Socket.io running on port 5001");
});

// ─── MongoDB ─────────────────────────────────────────────────────────────────
async function connectDB() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("✅ [OrderConsumer] MongoDB connected");
}

// ─── Event Handlers ───────────────────────────────────────────────────────────

async function handleOrderPlaced(event) {
  const { orderId, customerName, customerEmail, items, totalAmount, deliveryAddress, timestamp } = event;

  // Save brand new order to MongoDB
  const order = new Order({
    orderId,
    customerName,
    customerEmail,
    items,
    totalAmount,
    deliveryAddress,
    status: "PLACED",
    statusHistory: [
      {
        status: "PLACED",
        timestamp: new Date(timestamp),
        message: "Order received and being processed",
      },
    ],
  });

  await order.save();
  console.log(`✅ [OrderConsumer] Saved new order ${orderId} to MongoDB`);

  // Emit to all connected React clients
  io.emit("order:new", order.toObject());
  console.log(`📡 [OrderConsumer] Emitted order:new for ${orderId}`);
}

async function handleStatusUpdate(event) {
  const { orderId, status, message, timestamp } = event;

  // Find and update the order in MongoDB
  const order = await Order.findOneAndUpdate(
    { orderId },
    {
      $set: { status },
      $push: {
        statusHistory: {
          status,
          timestamp: new Date(timestamp),
          message,
        },
      },
    },
    { new: true } // return updated document
  );

  if (!order) {
    console.warn(`⚠️  [OrderConsumer] Order ${orderId} not found in DB for status update`);
    return;
  }

  console.log(`✅ [OrderConsumer] Updated order ${orderId} → ${status}`);

  // Emit to all connected React clients
  io.emit("order:updated", {
    orderId,
    status,
    message,
    statusHistory: order.statusHistory,
  });
  console.log(`📡 [OrderConsumer] Emitted order:updated for ${orderId} → ${status}`);
}

// ─── Main Consumer Logic ──────────────────────────────────────────────────────
async function startConsumer() {
  await connectDB();

  const consumer = kafka.consumer({
    groupId: "order-service", // Consumer Group ID
  });

  await consumer.connect();
  console.log("✅ [OrderConsumer] Kafka Consumer connected");

  // Subscribe to both topics
  await consumer.subscribe({ topic: "orders", fromBeginning: true });
  await consumer.subscribe({ topic: "order-status-updates", fromBeginning: true });

  console.log("👂 [OrderConsumer] Listening on topics: orders, order-status-updates");
  console.log("─".repeat(60));

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      const rawValue = message.value.toString();
      const event = JSON.parse(rawValue);

      console.log(`\n📨 [OrderConsumer] Received from topic="${topic}" partition=${partition}`);
      console.log(`   Event: ${event.eventType} | OrderId: ${event.orderId}`);

      try {
        if (topic === "orders" && event.eventType === "ORDER_PLACED") {
          await handleOrderPlaced(event);
        } else if (topic === "order-status-updates" && event.eventType === "ORDER_STATUS_UPDATE") {
          await handleStatusUpdate(event);
        }
      } catch (err) {
        console.error(`❌ [OrderConsumer] Error processing message:`, err.message);
      }
    },
  });
}

// ─── Graceful Shutdown ────────────────────────────────────────────────────────
process.on("SIGTERM", async () => {
  console.log("\n🛑 [OrderConsumer] Shutting down gracefully...");
  await mongoose.disconnect();
  process.exit(0);
});

startConsumer().catch((err) => {
  console.error("❌ [OrderConsumer] Fatal error:", err);
  process.exit(1);
});
