import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  Building2,
  KeyRound,
  Save,
  Upload,
  UserRound,
} from 'lucide-react';
import { resolveImageUrl } from '../../lib/api';
import {
  changePassword,
  fetchProfile,
  getCompanySettings,
  saveSession,
  getToken,
  updateCompanySettings,
  updateProfile,
  type CrmUser,
} from './crmApi';
import { errorMessage } from './crmUtils';
import { LoadingState, Spinner, useToast } from './crmUi';
import styles from './Crm.module.css';

type SettingsTab = 'venue' | 'profile' | 'security';

export default function CrmSettings({
  user,
  onUserChange,
}: {
  user: CrmUser;
  onUserChange: (next: CrmUser) => void;
}) {
  const { notify } = useToast();
  const [tab, setTab] = useState<SettingsTab>('venue');

  /* Venue / Company state */
  const [companyLoading, setCompanyLoading] = useState(true);
  const [companySaving, setCompanySaving] = useState(false);
  const [companyError, setCompanyError] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [companyShort, setCompanyShort] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [companyMobile, setCompanyMobile] = useState('');
  const [companyLandline, setCompanyLandline] = useState('');
  const [companyPlace, setCompanyPlace] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [logoPreview, setLogoPreview] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);

  /* Profile state */
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileUsername, setProfileUsername] = useState(user.username || '');
  const [profileEmail, setProfileEmail] = useState(user.email || '');
  const [profileMobile, setProfileMobile] = useState('');

  /* Password state */
  const [pwUsername, setPwUsername] = useState(user.username || '');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    let active = true;
    setCompanyLoading(true);
    getCompanySettings()
      .then(data => {
        if (!active) return;
        setCompanyName(data.company_name);
        setCompanyShort(data.company_short);
        setCompanyEmail(data.company_email);
        setCompanyMobile(data.company_mobile_no);
        setCompanyLandline(data.company_landline_no);
        setCompanyPlace(data.company_place);
        setCompanyAddress(data.company_address);
        if (data.company_logo) setLogoPreview(resolveImageUrl(data.company_logo, 'Company', ''));
      })
      .catch(err => { if (active) setCompanyError(errorMessage(err, 'Could not load venue details.')); })
      .finally(() => { if (active) setCompanyLoading(false); });

    setProfileLoading(true);
    fetchProfile()
      .then(profile => {
        if (!active) return;
        setProfileUsername(profile.username || user.username || '');
        setPwUsername(prev => prev || profile.username || user.username || '');
        setProfileEmail(profile.email || user.email || '');
        setProfileMobile(profile.mobile || '');
      })
      .catch(err => { if (active) setProfileError(errorMessage(err, 'Could not load profile details.')); })
      .finally(() => { if (active) setProfileLoading(false); });

    return () => { active = false; };
  }, [user.email, user.username]);

  const handleLogoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const saveCompany = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (companySaving) return;
    setCompanySaving(true);
    setCompanyError('');
    try {
      await updateCompanySettings(
        {
          company_name: companyName,
          company_short: companyShort,
          company_email: companyEmail,
          company_mobile_no: companyMobile,
          company_landline_no: companyLandline,
          company_address: companyAddress,
          company_place: companyPlace,
        },
        logoFile,
      );
      setLogoFile(null);
      notify('Venue details updated.', 'success');
    } catch (err) {
      setCompanyError(errorMessage(err, 'Could not update venue details.'));
    } finally {
      setCompanySaving(false);
    }
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (profileSaving) return;
    setProfileSaving(true);
    setProfileError('');
    try {
      await updateProfile({ mobile: profileMobile, email: profileEmail });
      const nextUser: CrmUser = { ...user, email: profileEmail.trim() || user.email };
      saveSession(getToken(), nextUser);
      onUserChange(nextUser);
      notify('Profile updated.', 'success');
    } catch (err) {
      setProfileError(errorMessage(err, 'Could not update profile.'));
    } finally {
      setProfileSaving(false);
    }
  };

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pwSaving) return;
    setPwError('');
    if (!pwUsername.trim() || !oldPassword || !newPassword) {
      setPwError('Fill in your username, current password and new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }
    setPwSaving(true);
    try {
      await changePassword({ username: pwUsername, old_password: oldPassword, new_password: newPassword });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('Password updated successfully.', 'success');
    } catch (err) {
      setPwError(errorMessage(err, 'Could not change password.'));
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.pageHeaderRow}>
        <div>
          <h1 className={styles.pageHeading}>Settings</h1>
          <p className={styles.pageSubheading}>Manage venue profile, account contact details and password.</p>
        </div>
      </header>

      <div className={styles.settingsTabs} role="tablist" aria-label="Settings sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'venue'}
          className={clsx(styles.settingsTab, tab === 'venue' && styles.settingsTabActive)}
          onClick={() => setTab('venue')}
        >
          <Building2 size={15} aria-hidden="true" /> Venue details
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'profile'}
          className={clsx(styles.settingsTab, tab === 'profile' && styles.settingsTabActive)}
          onClick={() => setTab('profile')}
        >
          <UserRound size={15} aria-hidden="true" /> Profile
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'security'}
          className={clsx(styles.settingsTab, tab === 'security' && styles.settingsTabActive)}
          onClick={() => setTab('security')}
        >
          <KeyRound size={15} aria-hidden="true" /> Password
        </button>
      </div>

      {tab === 'venue' && (
        <section className={clsx(styles.card, styles.settingsCard)}>
          {companyLoading ? <LoadingState variant="form" label="Loading venue details…" /> : (
            <form onSubmit={saveCompany} className={styles.settingsForm}>
              {companyError && (
                <div className={styles.formError} role="alert">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <span>{companyError}</span>
                </div>
              )}

              <div className={styles.logoUploadRow}>
                <div className={styles.logoPreviewBox}>
                  {logoPreview ? <img src={logoPreview} alt="Venue logo" /> : <Building2 size={24} aria-hidden="true" />}
                </div>
                <div>
                  <strong>Venue logo</strong>
                  <p className={styles.fieldHint}>Used on public website headers and backend communications.</p>
                  <label className={styles.btnSoftSm}>
                    <Upload size={14} aria-hidden="true" /> Upload logo
                    <input className={styles.srOnly} type="file" accept="image/*" onChange={handleLogoChange} />
                  </label>
                </div>
              </div>

              <div className={styles.formGridTwo}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Venue / company name</span>
                  <input className={styles.input} value={companyName} onChange={e => setCompanyName(e.target.value)} />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Short name</span>
                  <input className={styles.input} value={companyShort} onChange={e => setCompanyShort(e.target.value)} />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Email</span>
                  <input className={styles.input} type="email" value={companyEmail} onChange={e => setCompanyEmail(e.target.value)} />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Mobile number</span>
                  <input className={styles.input} value={companyMobile} onChange={e => setCompanyMobile(e.target.value)} />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Landline number</span>
                  <input className={styles.input} value={companyLandline} onChange={e => setCompanyLandline(e.target.value)} />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>City / place</span>
                  <input className={styles.input} value={companyPlace} onChange={e => setCompanyPlace(e.target.value)} />
                </label>
                <label className={clsx(styles.field, styles.fieldFull)}>
                  <span className={styles.fieldLabel}>Address</span>
                  <textarea className={styles.textarea} rows={3} value={companyAddress} onChange={e => setCompanyAddress(e.target.value)} />
                </label>
              </div>

              <div className={styles.settingsActions}>
                <button type="submit" className={styles.btnPrimary} disabled={companySaving}>
                  {companySaving ? <Spinner size={15} /> : <Save size={15} aria-hidden="true" />}
                  {companySaving ? 'Saving…' : 'Save venue details'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {tab === 'profile' && (
        <section className={clsx(styles.card, styles.settingsCard)}>
          {profileLoading ? <LoadingState variant="form" label="Loading profile…" /> : (
            <form onSubmit={saveProfile} className={styles.settingsForm}>
              {profileError && (
                <div className={styles.formError} role="alert">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <span>{profileError}</span>
                </div>
              )}
              <div className={styles.formGridTwo}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Username</span>
                  <input className={styles.input} value={profileUsername} disabled />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Role</span>
                  <input className={styles.input} value={user.role || 'Administrator'} disabled />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Mobile number</span>
                  <input className={styles.input} value={profileMobile} onChange={e => setProfileMobile(e.target.value)} />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Email address</span>
                  <input className={styles.input} type="email" value={profileEmail} onChange={e => setProfileEmail(e.target.value)} />
                </label>
              </div>
              <div className={styles.settingsActions}>
                <button type="submit" className={styles.btnPrimary} disabled={profileSaving}>
                  {profileSaving ? <Spinner size={15} /> : <Save size={15} aria-hidden="true" />}
                  {profileSaving ? 'Saving…' : 'Update profile'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {tab === 'security' && (
        <section className={clsx(styles.card, styles.settingsCard)}>
          <form onSubmit={savePassword} className={styles.settingsForm}>
            {pwError && (
              <div className={styles.formError} role="alert">
                <AlertTriangle size={16} aria-hidden="true" />
                <span>{pwError}</span>
              </div>
            )}
            <div className={styles.formGridTwo}>
              <label className={clsx(styles.field, styles.fieldFull)}>
                <span className={styles.fieldLabel}>Username</span>
                <input className={styles.input} value={pwUsername} onChange={e => setPwUsername(e.target.value)} autoComplete="username" />
              </label>
              <label className={clsx(styles.field, styles.fieldFull)}>
                <span className={styles.fieldLabel}>Current password</span>
                <input className={styles.input} type="password" value={oldPassword} onChange={e => setOldPassword(e.target.value)} autoComplete="current-password" />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>New password</span>
                <input className={styles.input} type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} autoComplete="new-password" />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Confirm new password</span>
                <input className={styles.input} type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} autoComplete="new-password" />
              </label>
            </div>
            <div className={styles.settingsActions}>
              <button type="submit" className={styles.btnPrimary} disabled={pwSaving}>
                {pwSaving ? <Spinner size={15} /> : <KeyRound size={15} aria-hidden="true" />}
                {pwSaving ? 'Updating…' : 'Change password'}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
