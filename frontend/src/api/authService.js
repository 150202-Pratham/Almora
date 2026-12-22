import axiosInstance from './axios';

const toApiError = (error, fallbackMessage) => {
  const data = error?.response?.data;
  if (data && typeof data === 'object') {
    return { ...data, message: data.message || data.error || fallbackMessage };
  }
  return { message: error?.message || fallbackMessage, status: error?.response?.status };
};

/** Persists the session shape the rest of the app reads (user + email). */
const persistSession = (user, email) => {
  if (user) localStorage.setItem('user', JSON.stringify(user));
  if (email) localStorage.setItem('userEmail', email);
};

const authService = {
  // POST /api/users/register { name, email, password }
  register: async (userData) => {
    try {
      const response = await axiosInstance.post('/users/register', {
        name: userData.name,
        email: userData.email,
        password: userData.password,
      });
      return response.data;
    } catch (error) {
      throw toApiError(error, 'Registration failed');
    }
  },

  // POST /api/auth/login { email, password }
  // Response: { message, token, tokenType, user: { id, name, email, phone, verified, role, createdAt } }
  login: async (credentials) => {
    try {
      const response = await axiosInstance.post('/auth/login', {
        email: credentials.email,
        password: credentials.password,
      });

      const token = response.data?.token;
      if (token) localStorage.setItem('token', token);

      const userData = response.data?.user || response.data;
      persistSession(userData, credentials.email);

      return response.data;
    } catch (error) {
      throw toApiError(error, 'Login failed');
    }
  },

  // GET /api/auth/verify-email?token=
  verifyEmail: async (token) => {
    if (!token) throw { message: 'Verification token is missing' };

    try {
      const response = await axiosInstance.get('/auth/verify-email', {
        params: { token },
      });
      return response.data;
    } catch (error) {
      throw toApiError(error, 'Email verification failed. The link may have expired.');
    }
  },

  // POST /api/auth/resetPassword { email }
  resetPassword: async (email) => {
    try {
      const response = await axiosInstance.post('/auth/resetPassword', { email });
      return response.data;
    } catch (error) {
      throw toApiError(error, 'Password reset failed');
    }
  },

  // Local session only - the backend has no logout endpoint.
  logout: () => {
    localStorage.removeItem('user');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('token');
  },

  getCurrentUser: () => {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  },

  getUserEmail: () => localStorage.getItem('userEmail'),

  // GET /api/users/byEmail?email=
  getUserByEmail: async (email) => {
    try {
      const response = await axiosInstance.get('/users/byEmail', { params: { email } });
      return response.data;
    } catch (error) {
      throw toApiError(error, 'Failed to fetch user');
    }
  },

  // PUT /api/users/{id} { name, email, phone, password }
  updateUserProfile: async (userId, updateData) => {
    try {
      const response = await axiosInstance.put(`/users/${userId}`, updateData);
      persistSession(response.data, response.data?.email);
      return response.data;
    } catch (error) {
      throw toApiError(error, 'Failed to update profile');
    }
  },

  // PUT /api/users/{id}/password { currentPassword, newPassword }
  updatePassword: async (userId, passwordData) => {
    try {
      const response = await axiosInstance.put(`/users/${userId}/password`, passwordData);
      return response.data;
    } catch (error) {
      throw toApiError(error, 'Failed to update password');
    }
  },
};

export default authService;
