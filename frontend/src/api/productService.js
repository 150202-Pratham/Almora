import axiosInstance from './axios';

/**
 * Product API.
 *
 * Backend contract (source of truth):
 *   GET /api/products?category&subCategory&brand&color&minPrice&maxPrice&keyword&page&size&sort
 *   -> { content, page, size, totalElements, totalPages, first, last }
 *
 * Notes on the query contract:
 * - category must be MEN or WOMEN; omitting it returns both.
 * - keyword is a case-insensitive "contains" match on the product name only.
 * - brand / color are exact matches, so pass the stored value.
 * - sort accepts a persisted entity field + direction, e.g. "price,desc".
 *   averageRating IS persisted, so "averageRating,desc" is valid (trending).
 */
const SORTABLE_FIELDS = [
  'id',
  'name',
  'price',
  'stock',
  'brand',
  'color',
  'category',
  'subCategory',
  'averageRating',
];

export const EMPTY_PAGE = {
  content: [],
  page: 0,
  size: 0,
  totalElements: 0,
  totalPages: 0,
  first: true,
  last: true,
};

const toApiError = (error, fallbackMessage) => {
  const data = error?.response?.data;
  if (data && typeof data === 'object') {
    return { ...data, message: data.message || data.error || fallbackMessage };
  }
  return { message: error?.message || fallbackMessage, status: error?.response?.status };
};

const normalizeSort = (sort) => {
  if (!sort) return '';
  const [rawField, rawDirection] = String(sort).split(',').map((part) => part.trim());
  if (!SORTABLE_FIELDS.includes(rawField)) return '';
  const direction = rawDirection?.toLowerCase() === 'desc' ? 'desc' : 'asc';
  return `${rawField},${direction}`;
};

const toNumber = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

/**
 * Builds the exact query object the backend's ProductFilterRequest expects,
 * dropping empty values so blank filters are not applied.
 */
export const buildProductQuery = (filters = {}) => {
  const query = {};

  const category = filters.category ? String(filters.category).toUpperCase() : '';
  if (category === 'MEN' || category === 'WOMEN') query.category = category;

  if (filters.subCategory) query.subCategory = String(filters.subCategory).trim();
  if (filters.brand) query.brand = String(filters.brand).trim();
  if (filters.color) query.color = String(filters.color).trim();
  if (filters.keyword) query.keyword = String(filters.keyword).trim();

  const minPrice = toNumber(filters.minPrice);
  const maxPrice = toNumber(filters.maxPrice);
  if (minPrice !== undefined) query.minPrice = minPrice;
  if (maxPrice !== undefined) query.maxPrice = maxPrice;

  const page = toNumber(filters.page);
  if (page !== undefined && page >= 0) query.page = Math.floor(page);

  const size = toNumber(filters.size);
  if (size !== undefined && size > 0) query.size = Math.floor(size);

  const sort = normalizeSort(filters.sort);
  if (sort) query.sort = sort;

  return query;
};

/** Guarantees the paged envelope even if the API ever answers with a bare array. */
export const normalizeProductPage = (data) => {
  if (Array.isArray(data)) {
    return {
      ...EMPTY_PAGE,
      content: data,
      size: data.length,
      totalElements: data.length,
      totalPages: data.length > 0 ? 1 : 0,
      first: true,
      last: true,
    };
  }

  if (!data || typeof data !== 'object') return { ...EMPTY_PAGE };

  const content = Array.isArray(data.content) ? data.content : [];
  const page = Number.isFinite(data.page) ? data.page : 0;
  return {
    content,
    page,
    size: Number.isFinite(data.size) ? data.size : content.length,
    totalElements: Number.isFinite(data.totalElements) ? data.totalElements : content.length,
    totalPages: Number.isFinite(data.totalPages) ? data.totalPages : content.length > 0 ? 1 : 0,
    first: typeof data.first === 'boolean' ? data.first : page === 0,
    last: typeof data.last === 'boolean' ? data.last : true,
  };
};

const productService = {
  /**
   * Canonical listing call. Returns the paged envelope:
   * { content, page, size, totalElements, totalPages, first, last }.
   */
  getProducts: async (filters = {}) => {
    try {
      const response = await axiosInstance.get('/products', {
        params: buildProductQuery(filters),
      });
      return normalizeProductPage(response.data);
    } catch (error) {
      throw toApiError(error, 'Failed to load products');
    }
  },

  getProductById: async (id) => {
    try {
      const response = await axiosInstance.get(`/products/${id}`);
      return response.data;
    } catch (error) {
      throw toApiError(error, 'Failed to load product details');
    }
  },

  createProduct: async (product) => {
    try {
      const response = await axiosInstance.post('/products', product);
      return response.data;
    } catch (error) {
      throw toApiError(error, 'Failed to create product');
    }
  },

  updateProduct: async (id, product) => {
    try {
      const response = await axiosInstance.put(`/products/${id}`, product);
      return response.data;
    } catch (error) {
      throw toApiError(error, 'Failed to update product');
    }
  },

  deleteProduct: async (id) => {
    try {
      const response = await axiosInstance.delete(`/products/${id}`);
      return response.data;
    } catch (error) {
      throw toApiError(error, 'Failed to delete product');
    }
  },

  uploadImage: async (file) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await axiosInstance.post('/products/images', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    } catch (error) {
      throw toApiError(error, 'Failed to upload image');
    }
  },

  /** Array helpers kept for existing callers; all use GET /products. */
  searchProducts: async (keyword, filters = {}) => {
    const page = await productService.getProducts({
      ...filters,
      keyword,
      page: filters.page ?? 0,
      size: filters.size ?? 24,
    });
    return page.content;
  },

  getProductsByCategory: async (category, filters = {}) => {
    const page = await productService.getProducts({ ...filters, category });
    return page.content;
  },

  getProductsByCategoryAndSubCategory: async (category, subCategory, filters = {}) => {
    const page = await productService.getProducts({ ...filters, category, subCategory });
    return page.content;
  },

  getAllProducts: async (filters = {}) => {
    const page = await productService.getProducts(filters);
    return page.content;
  },

  /** Trending / featured: highest rated across both categories. */
  getFeaturedProducts: async ({ size = 12 } = {}) => {
    const page = await productService.getProducts({
      page: 0,
      size,
      sort: 'averageRating,desc',
    });
    return page.content;
  },

  /** Backend only supports MEN and WOMEN. */
  getCategories: async () => ['MEN', 'WOMEN'],
};

export default productService;
