const { Kafka } = require("kafkajs");
require("dotenv").config();

// Single Kafka instance shared across the app
const kafka = new Kafka({
  clientId: "order-demo-app",
  brokers: [process.env.KAFKA_BROKER || "localhost:9092"],
  // Retry config - important for when Kafka is starting up
  retry: {
    initialRetryTime: 300,
    retries: 10,
  },
});

module.exports = kafka;
