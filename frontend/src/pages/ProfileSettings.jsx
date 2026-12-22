import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { FiLogOut } from 'react-icons/fi';
import { useAuth } from '../hooks/useAuth';
import authService from '../api/authService';
import { Button, Input } from '../components/ui';
import { cn } from '../lib/cn';

const TABS = [
  { id: 'profile', label: 'Account' },
  { id: 'password', label: 'Password' },
];

const ProfileSettings = () => {
  const { user, logout, refreshUser } = useAuth();
  const [tab, setTab] = useState('profile');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [profileData, setProfileData] = useState({ name: '', email: '', phone: '', address: '' });
  const [profileErrors, setProfileErrors] = useState({});

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});

  useEffect(() => {
    if (!user) return;
    setProfileData({
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || '',
      address: user.address || '',
    });
  }, [user]);

  if (!user) {
    return (
      <div className="shell py-20 text-center">
        <p className="text-sm text-muted">Sign in to manage your account.</p>
        <Button to="/login" className="mt-4">
          Sign in
        </Button>
      </div>
    );
  }

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setProfileData((state) => ({ ...state, [name]: value }));
    if (profileErrors[name]) setProfileErrors((state) => ({ ...state, [name]: '' }));
  };

  const handlePasswordChange = (event) => {
    const { name, value } = event.target;
    setPasswordData((state) => ({ ...state, [name]: value }));
    if (passwordErrors[name]) setPasswordErrors((state) => ({ ...state, [name]: '' }));
  };

  const submitProfile = async (event) => {
    event.preventDefault();

    const errors = {};
    if (!profileData.name.trim()) errors.name = 'Enter your name';
    if (!profileData.email.trim()) errors.email = 'Enter your email';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileData.email)) errors.email = 'Check this email';

    setProfileErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSavingProfile(true);
    try {
      await authService.updateUserProfile(user.id, {
        name: profileData.name.trim(),
        email: profileData.email.trim(),
        phone: profileData.phone.trim(),
        address: profileData.address.trim(),
      });
      refreshUser();
      toast.success('Account details saved');
    } catch (error) {
      toast.error(error?.message || 'Could not save your details');
    } finally {
      setSavingProfile(false);
    }
  };

  const submitPassword = async (event) => {
    event.preventDefault();

    const errors = {};
    if (!passwordData.currentPassword) errors.currentPassword = 'Enter your current password';
    if (!passwordData.newPassword) errors.newPassword = 'Choose a new password';
    else if (passwordData.newPassword.length < 6) errors.newPassword = 'Use at least 6 characters';
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    setPasswordErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSavingPassword(true);
    try {
      await authService.updatePassword(user.id, {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });
      toast.success('Password updated');
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      toast.error(error?.message || 'Could not update the password');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="shell py-10 lg:py-14">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">Account</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Settings</h1>
          <p className="mt-1 text-sm text-muted">Manage how we reach you and keep your account secure.</p>
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-danger"
        >
          <FiLogOut aria-hidden="true" className="h-3.5 w-3.5" /> Sign out
        </button>
      </header>

      <div className="mt-8 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-5 py-4">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-ink text-[13px] font-semibold text-canvas">
          {(user.name || user.email || 'A').slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-ink">{user.name || 'Almora customer'}</p>
          <p className="truncate text-[12px] text-muted">{user.email}</p>
        </div>
        <span
          className={cn(
            'ml-auto rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]',
            user.verified ? 'bg-accent/10 text-ink' : 'bg-ink/[0.06] text-muted'
          )}
        >
          {user.verified ? 'Verified' : 'Unverified'}
        </span>
      </div>

      <div className="mt-6 inline-flex rounded-full border border-line bg-surface p-1">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-pressed={tab === item.id}
            className={cn(
              'rounded-full px-5 py-2 text-[13px] font-semibold transition',
              tab === item.id ? 'bg-ink text-canvas' : 'text-muted hover:text-ink'
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-6 max-w-xl rounded-2xl border border-line bg-surface p-6 sm:p-8">
        {tab === 'profile' ? (
          <form onSubmit={submitProfile} noValidate>
            <h2 className="text-sm font-semibold text-ink">Account details</h2>

            <div className="mt-5 space-y-5">
              <Input
                label="Full name"
                name="name"
                autoComplete="name"
                value={profileData.name}
                onChange={handleProfileChange}
                error={profileErrors.name}
              />
              <Input
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                value={profileData.email}
                onChange={handleProfileChange}
                error={profileErrors.email}
              />
              <Input
                label="Phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                value={profileData.phone}
                onChange={handleProfileChange}
                placeholder="Optional"
              />
              <div>
                <label htmlFor="address" className="mb-2 block text-[13px] font-semibold text-ink">
                  Default address
                </label>
                <textarea
                  id="address"
                  name="address"
                  rows={3}
                  value={profileData.address}
                  onChange={handleProfileChange}
                  placeholder="Optional — used to prefill checkout"
                  className="w-full resize-none rounded-xl border border-line bg-canvas p-3 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-accent focus:ring-4 focus:ring-accent/15"
                />
              </div>
            </div>

            <Button type="submit" className="mt-6" loading={savingProfile}>
              Save changes
            </Button>
          </form>
        ) : (
          <form onSubmit={submitPassword} noValidate>
            <h2 className="text-sm font-semibold text-ink">Change password</h2>

            <div className="mt-5 space-y-5">
              <Input
                label="Current password"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                value={passwordData.currentPassword}
                onChange={handlePasswordChange}
                error={passwordErrors.currentPassword}
              />
              <Input
                label="New password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                value={passwordData.newPassword}
                onChange={handlePasswordChange}
                error={passwordErrors.newPassword}
                hint="At least 6 characters."
              />
              <Input
                label="Confirm new password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={passwordData.confirmPassword}
                onChange={handlePasswordChange}
                error={passwordErrors.confirmPassword}
              />
            </div>

            <Button type="submit" className="mt-6" loading={savingPassword}>
              Update password
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};

export default ProfileSettings;
