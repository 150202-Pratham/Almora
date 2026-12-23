import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import orderService from '../api/orderService';
import { Button, Card } from '../components/ui';
import { FiRefreshCw } from 'react-icons/fi';

const STATUSES = ['PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

const statusColor = (s) => {
  switch (s) {
    case 'DELIVERED': return 'text-success';
    case 'CANCELLED': return 'text-danger';
    case 'SHIPPED': return 'text-accent';
    default: return 'text-muted';
  }
};

const AdminOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updating, setUpdating] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await orderService.getAllOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleStatus = async (orderId, status) => {
    setUpdating(orderId);
    try {
      await orderService.updateOrderStatusAdmin(orderId, status);
      toast.success(`Order #${orderId} -> ${status}`);
      await load();
    } catch (err) {
      toast.error(err?.message || 'Update failed');
    } finally {
      setUpdating(null);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-ink">Orders</h1>
        <Button variant="outline" size="sm" onClick={load}>
          <FiRefreshCw aria-hidden="true" /> Refresh
        </Button>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>
      )}

      <Card className="mt-4 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-line bg-surface-alt text-[11px] uppercase tracking-[0.14em] text-muted">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Update status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted">Loading…</td></tr>
              ) : orders.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted">No orders yet.</td></tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-2 font-medium text-ink">#{o.id}</td>
                    <td className="px-4 py-2 text-muted">{o.user?.email || '—'}</td>
                    <td className="px-4 py-2 text-ink">₹{Number(o.totalAmount ?? o.totalPrice ?? 0).toLocaleString('en-IN')}</td>
                    <td className={`px-4 py-2 font-semibold ${statusColor(o.status)}`}>{o.status}</td>
                    <td className="px-4 py-2 text-muted">{o.createdAt ? new Date(o.createdAt).toLocaleString() : '—'}</td>
                    <td className="px-4 py-2 text-right">
                      <select
                        disabled={updating === o.id}
                        value={o.status}
                        onChange={(e) => handleStatus(o.id, e.target.value)}
                        className="rounded-lg border border-line bg-surface px-2 py-1 text-[12px] text-ink"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default AdminOrders;