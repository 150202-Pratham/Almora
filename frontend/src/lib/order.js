export const formatPrice = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

export const STATUS_STYLES = {
  PLACED: 'bg-ink/[0.06] text-ink',
  PENDING: 'bg-ink/[0.06] text-ink',
  PAID: 'bg-accent/10 text-ink',
  SHIPPED: 'bg-ink text-canvas',
  DELIVERED: 'bg-accent text-accent-ink',
  CANCELLED: 'bg-ink/[0.06] text-muted line-through',
};

export const orderStatus = (status) => String(status || '').toUpperCase();

/** PLACED is still in the backend enum even though new orders start as PENDING. */
export const canCancel = (status) => ['PLACED', 'PENDING', 'PAID'].includes(orderStatus(status));

/** The API stores the address as a JSON string; older rows may hold plain text. */
export const parseShippingAddress = (address) => {
  if (!address) return null;

  if (typeof address === 'object') return address;

  if (typeof address === 'string') {
    try {
      const parsed = JSON.parse(address);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // Not JSON - fall through to the plain-text shape.
    }
    return { address };
  }

  return null;
};

export const formatAddressLine = (address) => {
  const parsed = parseShippingAddress(address);
  if (!parsed) return null;

  return [parsed.address, [parsed.city, parsed.state].filter(Boolean).join(', '), parsed.pincode]
    .filter(Boolean)
    .join(' · ');
};
