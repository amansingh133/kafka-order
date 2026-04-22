/**
 * NOTIFICATION CONSUMER — Consumer Group: "notification-service"
 *
 * This is a completely SEPARATE consumer group from "order-service".
 * This means it gets its OWN copy of every message — independently.
 *
 * KEY DEMO POINT:
 *   Even though orderConsumer.js already consumed these messages,
 *   this consumer ALSO receives all of them because it's a different group.
 *   This is the power of Kafka vs traditional queues!
 *
 * In a real app: this would send emails/SMS using SendGrid/Twilio.
 * In this demo: we just log beautifully to show independent consumption.
 *
 * Run with: npm run consumer:notification
 */

require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const kafka = require("../kafka/kafkaClient");

// Emoji map for visual demo appeal
const STATUS_EMOJI = {
  PLACED: "🛒",
  CONFIRMED: "✅",
  PREPARING: "👨‍🍳",
  OUT_FOR_DELIVERY: "🛵",
  DELIVERED: "🎉",
  CANCELLED: "❌",
};

// Simulated notification sender
function sendNotification(type, data) {
  const border = "─".repeat(55);
  console.log(`\n${border}`);
  console.log(`📧 NOTIFICATION SERVICE — ${type}`);
  console.log(border);

  if (type === "ORDER_PLACED") {
    console.log(`  To:       ${data.customerEmail}`);
    console.log(`  Subject:  Order Received — ${data.orderId}`);
    console.log(`  Body:     Hi ${data.customerName}!`);
    console.log(`            Your order has been placed successfully.`);
    console.log(`            Order ID: ${data.orderId}`);
    console.log(`            Total:    ₹${data.totalAmount}`);
    console.log(`            Items:    ${data.items.map((i) => `${i.name} x${i.quantity}`).join(", ")}`);
    console.log(`  [SIMULATED - In production: SendGrid/Nodemailer would send this]`);
  }

  if (type === "ORDER_STATUS_UPDATE") {
    const emoji = STATUS_EMOJI[data.status] || "📦";
    console.log(`  To:       ${data.customerEmail || "customer@example.com"}`);
    console.log(`  Subject:  ${emoji} Order Update — ${data.orderId}`);
    console.log(`  Body:     ${data.message}`);
    console.log(`  Status:   ${data.status}`);
    console.log(`  [SIMULATED - In production: SMS via Twilio would be sent]`);
  }

  console.log(border);
}

async function startNotificationConsumer() {
  const consumer = kafka.consumer({
    groupId: "notification-service", // DIFFERENT group from order-service
  });

  await consumer.connect();
  console.log("✅ [NotificationConsumer] Kafka Consumer connected");

  await consumer.subscribe({ topic: "orders", fromBeginning: true });
  await consumer.subscribe({ topic: "order-status-updates", fromBeginning: true });

  console.log("👂 [NotificationConsumer] Listening on topics: orders, order-status-updates");
  console.log("🔔 Consumer Group: notification-service (INDEPENDENT from order-service)");
  console.log("─".repeat(60));

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      const event = JSON.parse(message.value.toString());

      console.log(`\n📨 [NotificationConsumer] Received: ${event.eventType} from partition ${partition}`);

      if (topic === "orders" && event.eventType === "ORDER_PLACED") {
        sendNotification("ORDER_PLACED", event);
      } else if (topic === "order-status-updates" && event.eventType === "ORDER_STATUS_UPDATE") {
        sendNotification("ORDER_STATUS_UPDATE", event);
      }
    },
  });
}

process.on("SIGTERM", () => {
  console.log("\n🛑 [NotificationConsumer] Shutting down...");
  process.exit(0);
});

startNotificationConsumer().catch((err) => {
  console.error("❌ [NotificationConsumer] Fatal error:", err);
  process.exit(1);
});
