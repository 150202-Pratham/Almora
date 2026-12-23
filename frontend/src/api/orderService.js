import axiosInstance from './axios';
import authService from './authService';

const orderService = {
  // Place new order with payment - now using JSON body
  placeOrder: async (shippingAddress, paymentMethod = 'cod', paymentIntentId = null) => {
    try {
      const email = authService.getUserEmail();
      if (!email) throw new Error('User not logged in');
      
      const orderData = {
        email,
        shippingAddress: JSON.stringify(shippingAddress),
        paymentMethod,
      };

      // Add payment intent ID if payment is online
      if (paymentMethod !== 'cod' && paymentIntentId) {
        orderData.paymentIntentId = paymentIntentId;
      }
      
      const response = await axiosInstance.post('/orders/place', orderData);
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: 'Failed to place order' };
    }
  },

  // Create demo order for testing (without payment processing)
  createDemoOrder: async (shippingAddress) => {
    try {
      const email = authService.getUserEmail();
      if (!email) throw new Error('User not logged in');
      
      const response = await axiosInstance.post('/payment/demo-order', null, {
        params: {
          email,
          address: JSON.stringify(shippingAddress)
        }
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: 'Failed to create demo order' };
    }
  },

  // Get order history for user - requires email
  getUserOrders: async () => {
    try {
      const email = authService.getUserEmail();
      if (!email) throw new Error('User not logged in');
      
      const response = await axiosInstance.get('/orders/history', {
        params: { email }
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: 'Failed to fetch orders' };
    }
  },

  // Get order by ID - the API verifies the order belongs to this email
  getOrderById: async (orderId) => {
    try {
      const email = authService.getUserEmail();
      if (!email) throw new Error('User not logged in');

      const response = await axiosInstance.get(`/orders/get/${orderId}`, {
        params: { email }
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: 'Failed to fetch order details' };
    }
  },

  // Update order status - the API only lets a customer cancel their own order
  updateOrderStatus: async (orderId, status) => {
    if (status !== 'CANCELLED') {
      throw new Error('Customers can only cancel an order');
    }

    try {
      const email = authService.getUserEmail();
      if (!email) throw new Error('User not logged in');

      const response = await axiosInstance.put(`/orders/${orderId}/status`, null, {
        params: { status, email }
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: 'Failed to update order status' };
    }
  },

  // Cancel order - convenience method that sets status to CANCELLED
  cancelOrder: async (orderId) => {
    return orderService.updateOrderStatus(orderId, 'CANCELLED');
  },

  // Admin: fetch all orders
  getAllOrders: async () => {
    try {
      const response = await axiosInstance.get('/orders/admin/all');
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: 'Failed to fetch orders' };
    }
  },

  // Admin: update an order's status (PENDING, PAID, SHIPPED, DELIVERED, CANCELLED)
  updateOrderStatusAdmin: async (orderId, status) => {
    try {
      const response = await axiosInstance.put(`/orders/admin/${orderId}/status`, null, {
        params: { status },
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: 'Failed to update order status' };
    }
  },
};

export default orderService;