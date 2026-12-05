import { useCallback, useEffect, useRef, useState } from 'react';
import PortalLayout from '../../components/layout/PortalLayout.jsx';
import AlertBanner from '../../components/ui/AlertBanner.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { CardSkeleton } from '../../components/ui/Skeleton.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { authApi, membershipApi } from '../../services/api.js';
import { formatDateTime } from '../../utils/formatters.js';

const ALLOWED_PHOTO_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const MAX_SOURCE_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB client-side input guard before resizing

function resizePhotoToDataUri(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxSize = 256;
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const targetWidth = Math.max(1, Math.round((img.width || 256) * scale));
        const targetHeight = Math.max(1, Math.round((img.height || 256) * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outputType, 0.85));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export default function ProfileSettingsPage() {
  const { refreshUser } = useAuth();
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Editable form fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [profilePhoto, setProfilePhoto] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');

  // Password reset link request state
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  const syncFormFields = useCallback((data) => {
    setFullName(data?.fullName || '');
    setPhone(data?.phone || '');
    setProfilePhoto(data?.profilePhoto || '');
  }, []);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await membershipApi.getProfile();
      const loaded = res?.data || null;
      setProfile(loaded);
      syncFormFields(loaded);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [syncFormFields]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handlePhotoSelect(e) {
    setPhotoError('');
    setSaveError('');
    setSaveSuccess('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
      setPhotoError('Please choose a PNG, JPEG, or WebP image file.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_SOURCE_PHOTO_BYTES) {
      setPhotoError('Selected image must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }

    try {
      const resizedDataUri = await resizePhotoToDataUri(file);
      if (resizedDataUri.length > 700000) {
        setPhotoError('Compressed photo still exceeds size limit. Please pick a smaller image.');
        return;
      }
      setProfilePhoto(resizedDataUri);
    } catch (err) {
      setPhotoError(err.message || 'Unable to process selected image.');
    }
  }

  function handleRemovePhoto() {
    setPhotoError('');
    setSaveError('');
    setSaveSuccess('');
    setProfilePhoto('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleProfileSubmit(e) {
    e.preventDefault();
    setSaveError('');
    setSaveSuccess('');
    setPhotoError('');

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setSaveError('Full name must be between 2 and 100 characters.');
      return;
    }

    const trimmedPhone = phone.trim();
    if (trimmedPhone && !/^[+\d][\d\s()-]{6,19}$/.test(trimmedPhone)) {
      setSaveError('Please enter a valid phone number (7–20 digits and + - ( ) characters).');
      return;
    }

    setSaving(true);
    try {
      const res = await membershipApi.updateProfile({
        fullName: trimmedName,
        phone: trimmedPhone,
        profilePhoto,
      });
      const updated = res?.data || null;
      if (updated) {
        setProfile(updated);
        syncFormFields(updated);
      }
      await refreshUser();
      setSaveSuccess(res?.message || 'Profile updated successfully.');
    } catch (err) {
      setSaveError(err.message || 'Unable to update your profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRequestResetLink() {
    if (!profile?.email) return;
    setResetError('');
    setResetSuccess('');
    setResetLoading(true);
    try {
      const res = await authApi.forgotPassword(profile.email);
      setResetSuccess(
        res?.message || 'If an account exists for this email, a reset link has been sent.'
      );
    } catch (err) {
      setResetError(err.message || 'Could not request a password reset link.');
    } finally {
      setResetLoading(false);
    }
  }

  const initials = (fullName || profile?.fullName || 'FF')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <PortalLayout>
      <div className="flex flex-col gap-xs border-b border-outline-variant pb-lg">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
          Profile &amp; Account Settings
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Update your display name, contact number, and profile photo, or manage password security.
        </p>
      </div>

      {error && (
        <AlertBanner
          tone="error"
          title="Could not load profile"
          message={error}
          action={
            <Button variant="secondary" onClick={loadProfile}>
              Retry
            </Button>
          }
        />
      )}

      {loading ? (
        <CardSkeleton rows={3} />
      ) : profile ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
          {/* Editable Account Profile Form */}
          <section className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-lg">
            <div className="flex items-center justify-between gap-md">
              <h2 className="font-title text-title-lg text-on-surface">Account Details</h2>
              <Badge tone={profile.isEmailVerified ? 'success' : 'warning'}>
                {profile.isEmailVerified ? 'Verified Email' : 'Pending Verification'}
              </Badge>
            </div>

            {saveError && <AlertBanner tone="error" title="Update Failed" message={saveError} />}
            {saveSuccess && (
              <AlertBanner tone="success" title="Changes Saved" message={saveSuccess} />
            )}

            <form
              onSubmit={handleProfileSubmit}
              className="flex flex-col gap-md border-t border-outline-variant pt-lg"
              noValidate
            >
              {/* Profile Photo Control */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-md pb-md border-b border-outline-variant">
                {profilePhoto ? (
                  <img
                    src={profilePhoto}
                    alt={`${fullName || profile.fullName} profile photo`}
                    className="w-20 h-20 rounded-full object-cover border border-outline shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-surface-container-high border border-outline flex items-center justify-center font-headline text-headline-md text-on-surface shrink-0">
                    {initials}
                  </div>
                )}
                <div className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-on-surface">Profile Photo</span>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    PNG, JPEG, or WebP. Automatically resized for quick portal loading.
                  </p>
                  <div className="flex flex-wrap items-center gap-sm pt-xs">
                    <label
                      htmlFor="profile-photo-upload"
                      className="inline-flex items-center justify-center px-md py-xs rounded bg-surface-container-high border border-outline text-on-surface font-label text-label-md hover:bg-surface-container-highest cursor-pointer"
                    >
                      {profilePhoto ? 'Change Photo' : 'Upload Photo'}
                    </label>
                    <input
                      ref={fileInputRef}
                      id="profile-photo-upload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhotoSelect}
                      className="sr-only"
                    />
                    {profilePhoto && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={handleRemovePhoto}
                        className="px-sm py-xs text-error"
                      >
                        Remove Photo
                      </Button>
                    )}
                  </div>
                  {photoError && (
                    <span className="font-body text-body-sm text-error">{photoError}</span>
                  )}
                </div>
              </div>

              {/* Editable Full Name */}
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-on-surface">Full Name</span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                  placeholder="Enter your full name"
                  className="w-full px-md py-sm rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              {/* Editable Phone Number */}
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-on-surface">Phone Number</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={20}
                  placeholder="+91 98765 43210"
                  className="w-full px-md py-sm rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              {/* Read-Only Email & Member ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-md pt-xs">
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Email (Read-only)
                  </span>
                  <input
                    type="email"
                    value={profile.email}
                    readOnly
                    disabled
                    aria-readonly="true"
                    className="w-full px-md py-sm rounded bg-surface-container-high border border-outline-variant text-on-surface-variant font-body text-body-md cursor-not-allowed"
                  />
                </label>

                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Member ID (Read-only)
                  </span>
                  <input
                    type="text"
                    value={profile.id}
                    readOnly
                    disabled
                    aria-readonly="true"
                    className="w-full px-md py-sm rounded bg-surface-container-high border border-outline-variant text-on-surface-variant font-mono text-mono-md cursor-not-allowed"
                  />
                </label>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md pt-sm border-t border-outline-variant">
                <span className="font-body text-body-sm text-on-surface-variant">
                  Member Since: <span className="font-mono text-mono-md">{formatDateTime(profile.createdAt)}</span>
                </span>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving Changes...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </section>

          {/* Password & Security Card */}
          <section className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-md">
            <h2 className="font-title text-title-lg text-on-surface">Password &amp; Security</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Request a single-use, 30-minute password reset link for{' '}
              <span className="text-on-surface font-medium">{profile.email}</span>.
            </p>

            {resetError && (
              <AlertBanner tone="error" title="Reset Request Failed" message={resetError} />
            )}

            {resetSuccess && (
              <AlertBanner
                tone="success"
                title="Password Reset Link Requested"
                message={
                  import.meta.env.DEV
                    ? `${resetSuccess} If local SMTP is not configured, check the backend development terminal for the reset URL.`
                    : resetSuccess
                }
              />
            )}

            <Button
              type="button"
              variant="secondary"
              disabled={resetLoading}
              onClick={handleRequestResetLink}
              className="w-full"
            >
              {resetLoading ? 'Sending Reset Link...' : 'Request Password Reset Link'}
            </Button>
          </section>
        </div>
      ) : null}
    </PortalLayout>
  );
}
