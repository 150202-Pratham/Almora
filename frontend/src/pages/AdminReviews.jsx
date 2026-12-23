import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import adminService from '../api/adminService';
import { Button, Card, Input } from '../components/ui';
import { FiStar, FiSend } from 'react-icons/fi';

const AdminReviews = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [saving, setSaving] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminService.getAllReviews();
      setReviews(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Failed to load reviews');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleReply = async (id) => {
    const reply = replyDrafts[id] ?? '';
    setSaving(id);
    try {
      const updated = await adminService.replyToReview(id, reply);
      setReviews((prev) => prev.map((r) => (r.id === id ? updated : r)));
      setReplyDrafts((d) => ({ ...d, [id]: '' }));
      toast.success(reply.trim() ? 'Reply saved' : 'Reply cleared');
    } catch (err) {
      toast.error(err?.message || 'Reply failed');
    } finally {
      setSaving(null);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-ink">Reviews</h1>
        <Button variant="outline" size="sm" onClick={load}>Refresh</Button>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>
      )}

      <div className="mt-4 space-y-3">
        {loading ? (
          <p className="text-muted">Loading…</p>
        ) : reviews.length === 0 ? (
          <p className="text-muted">No reviews yet.</p>
        ) : (
          reviews.map((r) => (
            <Card key={r.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[13px] font-semibold text-ink">
                    {r.productName || `Product #${r.productId}`} · {r.userName}
                  </p>
                  <p className="text-[11px] text-muted">
                    {r.createdAt ? new Date(r.createdAt).toLocaleString() : ''}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-accent font-semibold text-[13px]">
                  <FiStar aria-hidden="true" /> {r.rating}/5
                </span>
              </div>
              <p className="mt-2 text-[13px] text-ink">{r.comment}</p>

              {r.adminReply && (
                <div className="mt-3 rounded-lg bg-surface-alt px-3 py-2 text-[12px]">
                  <p className="font-semibold text-muted">Admin reply</p>
                  <p className="text-ink">{r.adminReply}</p>
                  {r.repliedAt && (
                    <p className="mt-1 text-[10px] text-muted">{new Date(r.repliedAt).toLocaleString()}</p>
                  )}
                </div>
              )}

              <div className="mt-3 flex gap-2">
                <Input
                  value={replyDrafts[r.id] ?? r.adminReply ?? ''}
                  onChange={(e) => setReplyDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                  placeholder="Write a reply (leave empty to clear)"
                />
                <Button size="sm" onClick={() => handleReply(r.id)} disabled={saving === r.id}>
                  <FiSend aria-hidden="true" /> {saving === r.id ? 'Saving…' : 'Reply'}
                </Button>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};

export default AdminReviews;
