import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import adminService from '../api/adminService';
import { useAuth } from '../hooks/useAuth';
import { Button, Card } from '../components/ui';
import { FiRefreshCw } from 'react-icons/fi';

const AdminUsers = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updating, setUpdating] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminService.getUsers();
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const isSelf = (u) =>
    (currentUser?.id != null && u.id === currentUser.id) ||
    (currentUser?.email && u.email?.toLowerCase() === currentUser.email.toLowerCase());

  const handleRole = async (u) => {
    const nextRole = u.role === 'ADMIN' ? 'USER' : 'ADMIN';
    setUpdating(u.id);
    try {
      await adminService.updateUserRole(u.id, nextRole);
      toast.success(
        nextRole === 'ADMIN'
          ? `${u.email} is now an admin. They must log out and log in again to see the admin dashboard.`
          : `${u.email} is no longer an admin.`
      );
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
        <h1 className="text-2xl font-semibold text-ink">Users</h1>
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
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Verified</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-muted">Loading…</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-muted">No users yet.</td></tr>
              ) : (
                users.map((u) => {
                  const self = isSelf(u);
                  const isAdmin = u.role === 'ADMIN';
                  return (
                    <tr key={u.id} className="border-b border-line last:border-0">
                      <td className="px-4 py-2 font-medium text-ink">#{u.id}</td>
                      <td className="px-4 py-2 text-ink">{u.name || '—'}</td>
                      <td className="px-4 py-2 text-muted">{u.email}</td>
                      <td className="px-4 py-2 text-muted">{u.verified ? 'Yes' : 'No'}</td>
                      <td className="px-4 py-2 text-muted">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isAdmin ? 'bg-accent/10 text-accent' : 'bg-surface-alt text-muted'
                          }`}
                        >
                          {u.role || 'USER'}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <Button
                          variant={isAdmin ? 'outline' : 'primary'}
                          size="sm"
                          disabled={self || updating === u.id}
                          title={self ? 'You cannot change your own role' : undefined}
                          onClick={() => handleRole(u)}
                        >
                          {updating === u.id
                            ? 'Saving…'
                            : isAdmin
                              ? 'Remove admin'
                              : 'Make admin'}
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default AdminUsers;
