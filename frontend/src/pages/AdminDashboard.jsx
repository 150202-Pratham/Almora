import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar,
  PieChart, Pie, Cell,
  FunnelChart, Funnel, LabelList,
  Legend,
} from 'recharts';
import adminService from '../api/adminService';
import { Button, Card } from '../components/ui';
import { FiPackage, FiShoppingBag, FiStar, FiDollarSign, FiDownload, FiAlertTriangle } from 'react-icons/fi';

const PIE_COLORS = ['#c9a66b', '#1f6f8b', '#2f855a', '#b83232', '#6b7280', '#9333ea'];

const Stat = ({ icon: Icon, label, value, hint }) => (
  <Card className="p-5">
    <div className="flex items-center gap-3">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/10 text-accent">
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">{label}</p>
        <p className="mt-0.5 text-2xl font-semibold text-ink">{value}</p>
        {hint && <p className="text-[11px] text-muted">{hint}</p>}
      </div>
    </div>
  </Card>
);

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await adminService.getStats();
        if (!active) return;
        setStats(data);
      } catch (err) {
        if (active) setError(err?.message || 'Failed to load stats');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const handleDownload = async (format) => {
    setDownloading(format);
    try {
      await adminService.downloadSalesReport(format);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(err);
    } finally {
      setDownloading(null);
    }
  };

  if (loading) {
    return <p className="text-muted">Loading dashboard…</p>;
  }
  if (error) {
    return <p className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>;
  }
  if (!stats) return null;

  const revenueByMonth = (stats.revenueByMonth || []).map((m) => ({
    month: m.month,
    revenue: Number(m.revenue || 0),
    orders: Number(m.orders || 0),
  }));

  const statusData = Object.entries(stats.ordersByStatus || {}).map(([name, value]) => ({ name, value }));

  const topProducts = (stats.topProducts || []).map((p) => ({
    name: p.name || `#${p.id}`,
    quantity: Number(p.quantitySold || 0),
    revenue: Number(p.revenue || 0),
  }));

  const categoryData = (stats.categoryStats || []).map((c) => ({
    name: c.category,
    revenue: Number(c.revenue || 0),
    quantity: Number(c.quantity || 0),
  }));

  const ratingData = Object.entries(stats.ratingDistribution || {}).map(([rating, count]) => ({
    name: `${rating}★`,
    value: Number(count || 0),
  }));

  const funnelData = [
    { name: 'Placed', value: Number(stats.totalOrders || 0), fill: '#6b7280' },
    { name: 'Paid', value: Number(stats.ordersByStatus?.PAID || 0) + Number(stats.ordersByStatus?.SHIPPED || 0) + Number(stats.ordersByStatus?.DELIVERED || 0), fill: '#1f6f8b' },
    { name: 'Shipped', value: Number(stats.ordersByStatus?.SHIPPED || 0) + Number(stats.ordersByStatus?.DELIVERED || 0), fill: '#c9a66b' },
    { name: 'Delivered', value: Number(stats.ordersByStatus?.DELIVERED || 0), fill: '#2f855a' },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-ink">Overview</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => handleDownload('xlsx')} disabled={!!downloading}>
            <FiDownload aria-hidden="true" /> {downloading === 'xlsx' ? 'Preparing…' : 'Excel report'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleDownload('pdf')} disabled={!!downloading}>
            <FiDownload aria-hidden="true" /> {downloading === 'pdf' ? 'Preparing…' : 'PDF report'}
          </Button>
          <Button to="/admin/products" size="sm">
            <FiPackage aria-hidden="true" /> New product
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={FiPackage} label="Products" value={stats.totalProducts} hint="in catalog" />
        <Stat icon={FiShoppingBag} label="Orders" value={stats.totalOrders} hint="all time" />
        <Stat icon={FiDollarSign} label="Revenue" value={`₹${Number(stats.totalRevenue).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`} hint="paid/shipped/delivered" />
        <Stat icon={FiStar} label="Avg rating" value={Number(stats.averageRating || 0).toFixed(1)} hint={`${stats.totalReviews} reviews`} />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat icon={FiShoppingBag} label="Qty sold" value={stats.totalQuantitySold} hint="units" />
        <Stat icon={FiDollarSign} label="Avg order value" value={`₹${Number(stats.averageOrderValue || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`} />
        <Stat icon={FiAlertTriangle} label="Low stock" value={(stats.lowStockProducts || []).length} hint="≤ 5 units" />
      </div>

      {/* Revenue trend */}
      <Card className="mt-6 p-5">
        <h2 className="text-[14px] font-semibold text-ink">Revenue & orders over time</h2>
        <div className="mt-3 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={revenueByMonth}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line yAxisId="left" type="monotone" dataKey="revenue" stroke="#c9a66b" strokeWidth={2} name="Revenue" />
              <Line yAxisId="right" type="monotone" dataKey="orders" stroke="#1f6f8b" strokeWidth={2} name="Orders" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {/* Orders by status pie */}
        <Card className="p-5">
          <h2 className="text-[14px] font-semibold text-ink">Orders by status</h2>
          <div className="mt-3 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" outerRadius={90} label>
                  {statusData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Rating distribution */}
        <Card className="p-5">
          <h2 className="text-[14px] font-semibold text-ink">Rating distribution</h2>
          <div className="mt-3 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ratingData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" fill="#c9a66b" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Top products */}
      <Card className="mt-6 p-5">
        <h2 className="text-[14px] font-semibold text-ink">Top products by quantity sold</h2>
        <div className="mt-3 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={topProducts} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={160} />
              <Tooltip />
              <Bar dataKey="quantity" fill="#1f6f8b" name="Qty sold" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Category revenue */}
      <Card className="mt-6 p-5">
        <h2 className="text-[14px] font-semibold text-ink">Revenue by category</h2>
        <div className="mt-3 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="revenue" fill="#2f855a" name="Revenue" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Funnel */}
      <Card className="mt-6 p-5">
        <h2 className="text-[14px] font-semibold text-ink">Order funnel (placed → delivered)</h2>
        <div className="mt-3 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <FunnelChart>
              <Tooltip />
              <Funnel dataKey="value" data={funnelData} isAnimationActive>
                <LabelList position="right" fill="var(--ink)" stroke="none" dataKey="name" />
              </Funnel>
            </FunnelChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Low stock */}
      {(stats.lowStockProducts || []).length > 0 && (
        <Card className="mt-6 p-5">
          <h2 className="text-[14px] font-semibold text-ink">Low stock alerts</h2>
          <ul className="mt-3 divide-y divide-line">
            {(stats.lowStockProducts || []).map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2 text-[13px]">
                <span className="text-ink">{p.name}</span>
                <span className="text-danger font-semibold">{p.stock} left</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
};

export default AdminDashboard;
