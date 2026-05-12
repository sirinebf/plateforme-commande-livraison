const express = require('express');
const { graphqlHTTP } = require('express-graphql');
const { buildSchema } = require('graphql');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');

// Charger les fichiers .proto
const userProtoPath = path.join(__dirname, '../microservices/user/user.proto');
const orderProtoPath = path.join(__dirname, '../microservices/order/order.proto');
const deliveryProtoPath = path.join(__dirname, '../microservices/delivery/delivery.proto');

const userPackageDef = protoLoader.loadSync(userProtoPath, { keepCase: true });
const orderPackageDef = protoLoader.loadSync(orderProtoPath, { keepCase: true });
const deliveryPackageDef = protoLoader.loadSync(deliveryProtoPath, { keepCase: true });

const userProto = grpc.loadPackageDefinition(userPackageDef).user;
const orderProto = grpc.loadPackageDefinition(orderPackageDef).order;
const deliveryProto = grpc.loadPackageDefinition(deliveryPackageDef).delivery;

// Clients gRPC
const userClient = new userProto.UserService('localhost:50051', grpc.credentials.createInsecure());
const orderClient = new orderProto.OrderService('localhost:50052', grpc.credentials.createInsecure());
const deliveryClient = new deliveryProto.DeliveryService('localhost:50053', grpc.credentials.createInsecure());

// Schéma GraphQL (lire le fichier schema.gql)
const typeDefs = fs.readFileSync(path.join(__dirname, 'schema.gql'), 'utf8');
const schema = buildSchema(typeDefs);

// Résolveurs
const rootValue = {
  user: async ({ id }) => {
    return new Promise((resolve, reject) => {
      userClient.GetUser({ id }, (err, res) => err ? reject(err) : resolve(res));
    });
  },
  users: async () => {
    return new Promise((resolve, reject) => {
      userClient.ListUsers({}, (err, res) => err ? reject(err) : resolve(res.users));
    });
  },
  order: async ({ id }) => {
    return new Promise((resolve, reject) => {
      orderClient.GetOrder({ id }, (err, res) => err ? reject(err) : resolve(res));
    });
  },
  orders: async ({ customer_id }) => {
    return new Promise((resolve, reject) => {
      orderClient.ListOrders({ customer_id: customer_id || '' }, (err, res) => err ? reject(err) : resolve(res.orders));
    });
  },
  delivery: async ({ orderId }) => {
    return new Promise((resolve, reject) => {
      deliveryClient.GetDelivery({ order_id: orderId }, (err, res) => err ? reject(err) : resolve(res));
    });
  },
  orderWithDelivery: async ({ orderId }) => {
    const order = await new Promise((resolve, reject) => {
      orderClient.GetOrder({ id: orderId }, (err, res) => err ? reject(err) : resolve(res));
    });
    let delivery = null;
    try {
      delivery = await new Promise((resolve, reject) => {
        deliveryClient.GetDelivery({ order_id: orderId }, (err, res) => err ? reject(err) : resolve(res));
      });
    } catch(e) {}
    return { order, delivery };
  },
  createUser: async ({ name, email, role }) => {
    return new Promise((resolve, reject) => {
      userClient.CreateUser({ name, email, role }, (err, res) => err ? reject(err) : resolve(res));
    });
  },
  updateUser: async ({ id, name, email }) => {
    return new Promise((resolve, reject) => {
      userClient.UpdateUser({ id, name, email }, (err, res) => err ? reject(err) : resolve(res));
    });
  },
  deleteUser: async ({ id }) => {
    return new Promise((resolve, reject) => {
      userClient.DeleteUser({ id }, (err) => err ? reject(err) : resolve(true));
    });
  },
  createOrder: async ({ customer_id, items, total }) => {
    return new Promise((resolve, reject) => {
      orderClient.CreateOrder({ customer_id, items, total }, (err, res) => err ? reject(err) : resolve(res));
    });
  },
  updateOrderStatus: async ({ id, status }) => {
    return new Promise((resolve, reject) => {
      orderClient.UpdateOrderStatus({ id, status }, (err, res) => err ? reject(err) : resolve(res));
    });
  },
  updateDeliveryStatus: async ({ orderId, status }) => {
    return new Promise((resolve, reject) => {
      deliveryClient.UpdateDeliveryStatus({ order_id: orderId, status }, (err, res) => err ? reject(err) : resolve(res));
    });
  }
};

const app = express();
app.use(cors());
app.use(express.json());

// REST endpoints (inchangés)
app.post('/users', (req, res) => {
  userClient.CreateUser(req.body, (err, response) => {
    if (err) res.status(400).json({ error: err.message });
    else res.status(201).json(response);
  });
});
app.get('/users/:id', (req, res) => {
  userClient.GetUser({ id: req.params.id }, (err, response) => {
    if (err) res.status(err.code === 5 ? 404 : 400).json({ error: err.message });
    else res.json(response);
  });
});
app.put('/users/:id', (req, res) => {
  userClient.UpdateUser({ id: req.params.id, ...req.body }, (err, response) => {
    if (err) res.status(400).json({ error: err.message });
    else res.json(response);
  });
});
app.delete('/users/:id', (req, res) => {
  userClient.DeleteUser({ id: req.params.id }, (err) => {
    if (err) res.status(400).json({ error: err.message });
    else res.json({ success: true });
  });
});
app.get('/users', (req, res) => {
  userClient.ListUsers({}, (err, response) => {
    if (err) res.status(500).json({ error: err.message });
    else res.json(response.users);
  });
});

app.post('/orders', (req, res) => {
  orderClient.CreateOrder(req.body, (err, response) => {
    if (err) res.status(400).json({ error: err.message });
    else res.status(201).json(response);
  });
});
app.get('/orders/:id', (req, res) => {
  orderClient.GetOrder({ id: req.params.id }, (err, response) => {
    if (err) res.status(404).json({ error: err.message });
    else res.json(response);
  });
});
app.put('/orders/:id/status', (req, res) => {
  orderClient.UpdateOrderStatus({ id: req.params.id, status: req.body.status }, (err, response) => {
    if (err) res.status(400).json({ error: err.message });
    else res.json(response);
  });
});
app.get('/orders', (req, res) => {
  orderClient.ListOrders({ customer_id: req.query.customer_id || '' }, (err, response) => {
    if (err) res.status(500).json({ error: err.message });
    else res.json(response.orders);
  });
});

app.get('/deliveries/:orderId', (req, res) => {
  deliveryClient.GetDelivery({ order_id: req.params.orderId }, (err, response) => {
    if (err) res.status(404).json({ error: err.message });
    else res.json(response);
  });
});
app.put('/deliveries/:orderId/status', (req, res) => {
  deliveryClient.UpdateDeliveryStatus({ order_id: req.params.orderId, status: req.body.status }, (err, response) => {
    if (err) res.status(400).json({ error: err.message });
    else res.json(response);
  });
});

// GraphQL endpoint
app.use('/graphql', graphqlHTTP({
  schema: schema,
  rootValue: rootValue,
  graphiql: true, // interface de test
}));

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`API Gateway running on http://localhost:${PORT}`);
  console.log(`REST endpoints: /users, /orders, /deliveries`);
  console.log(`GraphQL: http://localhost:${PORT}/graphql`);
});