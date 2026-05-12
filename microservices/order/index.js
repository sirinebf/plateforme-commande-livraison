const path = require('path');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const db = require('./database');
const { v4: uuidv4 } = require('uuid');
const { emitOrderCreated } = require('./kafka-producer');

const PROTO_PATH = path.join(__dirname, 'order.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});
const orderProto = grpc.loadPackageDefinition(packageDefinition).order;

const orderService = {
  CreateOrder: (call, callback) => {
    const { customer_id, items, total } = call.request;
    const id = uuidv4();
    const status = 'pending';
    const created_at = new Date().toISOString();
    const itemsJson = JSON.stringify(items);
    db.run('INSERT INTO orders (id, customer_id, items, total, status, created_at) VALUES (?,?,?,?,?,?)',
      [id, customer_id, itemsJson, total, status, created_at], async (err) => {
        if (err) return callback({ code: grpc.status.INTERNAL, message: err.message });
        const newOrder = { id, customer_id, items, total, status, created_at };
        // Émettre l'événement Kafka (asynchrone, ne bloque pas la réponse)
        emitOrderCreated(newOrder).catch(console.error);
        callback(null, newOrder);
      });
  },
  GetOrder: (call, callback) => {
    db.get('SELECT * FROM orders WHERE id = ?', [call.request.id], (err, row) => {
      if (err) return callback(err);
      if (!row) return callback({ code: grpc.status.NOT_FOUND, message: 'Order not found' });
      row.items = JSON.parse(row.items);
      callback(null, row);
    });
  },
  UpdateOrderStatus: (call, callback) => {
    const { id, status } = call.request;
    db.run('UPDATE orders SET status = ? WHERE id = ?', [status, id], function(err) {
      if (err) return callback(err);
      if (this.changes === 0) return callback({ code: grpc.status.NOT_FOUND, message: 'Order not found' });
      db.get('SELECT * FROM orders WHERE id = ?', [id], (err, row) => {
        if (err) return callback(err);
        row.items = JSON.parse(row.items);
        callback(null, row);
      });
    });
  },
  ListOrders: (call, callback) => {
    const { customer_id } = call.request;
    let query = 'SELECT * FROM orders';
    let params = [];
    if (customer_id) {
      query += ' WHERE customer_id = ?';
      params.push(customer_id);
    }
    db.all(query, params, (err, rows) => {
      if (err) return callback(err);
      rows = rows.map(row => ({ ...row, items: JSON.parse(row.items) }));
      callback(null, { orders: rows });
    });
  }
};

function main() {
  const server = new grpc.Server();
  server.addService(orderProto.OrderService.service, orderService);
  server.bindAsync('0.0.0.0:50052', grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      console.error('Failed to bind order service:', err);
      return;
    }
    console.log(`Order microservice running on port ${port}`);
  });
}
main();