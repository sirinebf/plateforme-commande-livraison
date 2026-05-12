module.exports = (userClient, orderClient, deliveryClient) => ({
  Query: {
    user: async (_, { id }) => {
      return new Promise((resolve, reject) => {
        userClient.GetUser({ id }, (err, res) => err ? reject(err) : resolve(res));
      });
    },
    users: async () => {
      return new Promise((resolve, reject) => {
        userClient.ListUsers({}, (err, res) => err ? reject(err) : resolve(res.users));
      });
    },
    order: async (_, { id }) => {
      return new Promise((resolve, reject) => {
        orderClient.GetOrder({ id }, (err, res) => err ? reject(err) : resolve(res));
      });
    },
    orders: async (_, { customer_id }) => {
      return new Promise((resolve, reject) => {
        orderClient.ListOrders({ customer_id: customer_id || '' }, (err, res) => err ? reject(err) : resolve(res.orders));
      });
    },
    delivery: async (_, { orderId }) => {
      return new Promise((resolve, reject) => {
        deliveryClient.GetDelivery({ order_id: orderId }, (err, res) => err ? reject(err) : resolve(res));
      });
    },
    orderWithDelivery: async (_, { orderId }) => {
      const order = await new Promise((resolve, reject) => {
        orderClient.GetOrder({ id: orderId }, (err, res) => err ? reject(err) : resolve(res));
      });
      let delivery = null;
      try {
        delivery = await new Promise((resolve, reject) => {
          deliveryClient.GetDelivery({ order_id: orderId }, (err, res) => err ? reject(err) : resolve(res));
        });
      } catch(e) { /* no delivery yet */ }
      return { order, delivery };
    }
  },
  Mutation: {
    createUser: async (_, { name, email, role }) => {
      return new Promise((resolve, reject) => {
        userClient.CreateUser({ name, email, role }, (err, res) => err ? reject(err) : resolve(res));
      });
    },
    updateUser: async (_, { id, name, email }) => {
      return new Promise((resolve, reject) => {
        userClient.UpdateUser({ id, name, email }, (err, res) => err ? reject(err) : resolve(res));
      });
    },
    deleteUser: async (_, { id }) => {
      return new Promise((resolve, reject) => {
        userClient.DeleteUser({ id }, (err) => err ? reject(err) : resolve(true));
      });
    },
    createOrder: async (_, { customer_id, items, total }) => {
      return new Promise((resolve, reject) => {
        orderClient.CreateOrder({ customer_id, items, total }, (err, res) => err ? reject(err) : resolve(res));
      });
    },
    updateOrderStatus: async (_, { id, status }) => {
      return new Promise((resolve, reject) => {
        orderClient.UpdateOrderStatus({ id, status }, (err, res) => err ? reject(err) : resolve(res));
      });
    },
    updateDeliveryStatus: async (_, { orderId, status }) => {
      return new Promise((resolve, reject) => {
        deliveryClient.UpdateDeliveryStatus({ order_id: orderId, status }, (err, res) => err ? reject(err) : resolve(res));
      });
    }
  }
});