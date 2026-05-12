const { Kafka } = require('kafkajs');

const kafka = new Kafka({
  clientId: 'order-service',
  brokers: ['localhost:9092']
});

const producer = kafka.producer();
let isConnected = false;

async function connectProducer() {
  if (!isConnected) {
    await producer.connect();
    isConnected = true;
    console.log('Kafka producer connected');
  }
}

async function emitOrderCreated(order) {
  await connectProducer();
  await producer.send({
    topic: 'order.created',
    messages: [{ key: order.id, value: JSON.stringify(order) }]
  });
  console.log(`Event order.created emitted for order ${order.id}`);
}

module.exports = { emitOrderCreated };