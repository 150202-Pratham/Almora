import axiosInstance from './axios';

const adminService = {
  getStats: async () => {
    const res = await axiosInstance.get('/admin/stats');
    return res.data;
  },

  downloadSalesReport: async (format = 'xlsx') => {
    const res = await axiosInstance.get('/admin/reports/sales', {
      params: { format },
      responseType: 'blob',
    });
    const blob = res.data;
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const disposition = res.headers?.['content-disposition'] || '';
    const match = disposition.match(/filename="?([^";]+)"?/i);
    a.download = match ? match[1] : `almora-sales-report.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  getAllReviews: async () => {
    const res = await axiosInstance.get('/reviews/admin/all');
    return res.data;
  },

  replyToReview: async (id, reply) => {
    const res = await axiosInstance.put(`/reviews/admin/${id}/reply`, { reply });
    return res.data;
  },

  getUsers: async () => {
    const res = await axiosInstance.get('/admin/users');
    return res.data;
  },

  updateUserRole: async (id, role) => {
    const res = await axiosInstance.put(`/admin/users/${id}/role`, { role });
    return res.data;
  },
};

export default adminService;
