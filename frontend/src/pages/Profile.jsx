import { useEffect, useState } from 'react'
import ProfilePhotoPicker from '../components/ProfilePhotoPicker'
import useAuth from '../hooks/useAuth'
import { profileService } from '../services/profileService'

function Profile() {
  const { user, updateUser } = useAuth()
  const [profile, setProfile] = useState(user || {})
  const [name, setName] = useState(user?.name || '')
  const [campusId, setCampusId] = useState(user?.campus_id || '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [profileMessage, setProfileMessage] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [profileError, setProfileError] = useState(false)
  const [passwordError, setPasswordError] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [isSavingPassword, setIsSavingPassword] = useState(false)

  useEffect(() => {
    let active = true
    const loadProfile = async () => {
      const result = await profileService.getProfile()
      if (!active) return
      if (result.success && result.profile) {
        setProfile(result.profile)
        setName(result.profile.name || '')
        setCampusId(result.profile.campus_id || '')
        updateUser(result.profile)
      } else {
        setProfileMessage(result.message || 'Could not load profile.')
        setProfileError(true)
      }
      setIsLoading(false)
    }
    loadProfile()
    return () => { active = false }
  }, [updateUser])

  const handleProfileSubmit = async (event) => {
    event.preventDefault()
    setIsSavingProfile(true)
    setProfileMessage('')
    setProfileError(false)
    const result = await profileService.updateProfile({
      name: name.trim(),
      campus_id: campusId.trim() || null,
    })
    setIsSavingProfile(false)
    if (!result.success) {
      setProfileMessage(result.message)
      setProfileError(true)
      return
    }
    setProfile(result.profile)
    setCampusId(result.profile.campus_id || '')
    updateUser(result.profile)
    setProfileMessage(result.message || 'Profile updated successfully.')
  }

  const handlePasswordSubmit = async (event) => {
    event.preventDefault()
    setIsSavingPassword(true)
    setPasswordMessage('')
    setPasswordError(false)
    const result = await profileService.updatePassword({
      current_password: currentPassword,
      password,
      password_confirmation: passwordConfirmation,
    })
    setIsSavingPassword(false)
    if (!result.success) {
      setPasswordMessage(result.message)
      setPasswordError(true)
      return
    }
    setCurrentPassword('')
    setPassword('')
    setPasswordConfirmation('')
    setPasswordMessage(result.message)
  }

  const handlePhotoChange = (avatarUrl) => {
    const updated = { ...profile, avatar_url: avatarUrl }
    setProfile(updated)
    updateUser({ avatar_url: avatarUrl })
  }

  return (
    <main className="content-wrap narrow-content">
      <section className="page-heading">
        <div>
          <p className="eyebrow">CAMPUS ACCOUNT</p>
          <h1>My Profile</h1>
          <p className="muted">Manage your campus account information and security.</p>
        </div>
      </section>

      <section className="profile-panel">
        <div className="profile-heading">
          <ProfilePhotoPicker key={profile.avatar_url || 'no-photo'} photoUrl={profile.avatar_url || ''} onPhotoChange={handlePhotoChange} />
          <div>
            <strong>{profile.name || user?.name || 'Campus User'}</strong>
            <small>{profile.email || user?.email || ''}</small>
          </div>
        </div>

        {isLoading ? <p className="muted">Loading profile...</p> : <form className="form-grid" onSubmit={handleProfileSubmit}>
          <label className="field">
            Full name
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required />
          </label>
          <label className="field">
            Campus email
            <input type="email" value={profile.email || ''} readOnly />
          </label>
          <label className="field">
            Student / Staff ID
            <input value={campusId} onChange={(event) => setCampusId(event.target.value)} maxLength={50} placeholder="Not provided" />
          </label>
          <div className="full-field">
            <button className="button button-primary" type="submit" disabled={isSavingProfile || !name.trim()}>
              {isSavingProfile ? 'Saving...' : 'Save changes'}
            </button>
            {profileMessage && <p className={`inline-message ${profileError ? 'form-error' : ''}`} role="status">{profileMessage}</p>}
          </div>
        </form>}

        <p className="source-caption">The current campus account API supports name, email, campus ID, account status, role, and profile photo. Faculty and study program are not available in the backend user profile.</p>
      </section>

      <section className="profile-panel profile-security-panel">
        <div className="section-heading">
          <p className="eyebrow">ACCOUNT SECURITY</p>
          <h2>Change Password</h2>
          <p className="muted">Use at least 8 characters, including letters and numbers.</p>
        </div>
        <form className="form-grid" onSubmit={handlePasswordSubmit}>
          <label className="field full-field">
            Current password
            <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required />
          </label>
          <label className="field">
            New password
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={8} required />
          </label>
          <label className="field">
            Confirm new password
            <input type="password" value={passwordConfirmation} onChange={(event) => setPasswordConfirmation(event.target.value)} autoComplete="new-password" minLength={8} required />
          </label>
          <div className="full-field">
            <button className="button button-primary" type="submit" disabled={isSavingPassword || !currentPassword || !password || !passwordConfirmation}>
              {isSavingPassword ? 'Updating...' : 'Update password'}
            </button>
            {passwordMessage && <p className={`inline-message ${passwordError ? 'form-error' : ''}`} role="status">{passwordMessage}</p>}
          </div>
        </form>
      </section>
    </main>
  )
}

export default Profile
