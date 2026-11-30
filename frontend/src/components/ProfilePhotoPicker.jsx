import { useEffect, useRef, useState } from 'react'
import { profileService } from '../services/profileService'

function ProfilePhotoPicker({ size = 'large', photoUrl = '', onPhotoChange }) {
  const [photo, setPhoto] = useState(photoUrl)
  const [dialog, setDialog] = useState('')
  const [preview, setPreview] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [message, setMessage] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const inputRef = useRef(null)
  const previewUrlRef = useRef('')

  const releasePreview = () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    previewUrlRef.current = ''
    setPreview('')
  }

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
  }, [])


  const openFilePicker = () => {
    setMessage('')
    inputRef.current?.click()
  }

  const handleFile = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setMessage('Choose a JPG, PNG, or WEBP image.')
      setDialog('menu')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setMessage('Choose an image smaller than 2 MB.')
      setDialog('menu')
      return
    }
    setSelectedFile(file)
    releasePreview()
    const previewUrl = URL.createObjectURL(file)
    previewUrlRef.current = previewUrl
    setPreview(previewUrl)
    setDialog('preview')
  }

  const savePhoto = async () => {
    if (!selectedFile) return
    setIsSaving(true)
    const result = await profileService.uploadPhoto(selectedFile)
    setIsSaving(false)
    if (!result.success) {
      setMessage(result.message)
      return
    }
    setPhoto(result.photoUrl)
    onPhotoChange?.(result.photoUrl)
    setDialog('')
    releasePreview()
    setSelectedFile(null)
    setMessage('Profile photo updated successfully.')
  }

  const removePhoto = async () => {
    setIsSaving(true)
    const result = await profileService.deletePhoto()
    setIsSaving(false)
    if (!result.success) {
      setMessage(result.message)
      return
    }
    setPhoto('')
    onPhotoChange?.(null)
    setDialog('')
    setMessage('Profile photo removed.')
  }

  return (
    <div className={`photo-picker photo-picker--${size}`}>
      <button type="button" className="photo-avatar" onClick={() => { setMessage(''); setDialog('menu') }} aria-label="Change profile photo">
        {photo ? <img src={photo} alt="Profile" /> : <span aria-hidden="true">P</span>}
        {size === 'large' && <span className="photo-camera" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7h3l1.5-2h7L17 7h3v12H4z" /><circle cx="12" cy="13" r="3.5" /></svg></span>}
      </button>
      <input ref={inputRef} className="visually-hidden-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFile} aria-label="Choose a profile photo" />
      {message && <p className="photo-status" role="status">{message}</p>}
      {dialog && <div className="photo-dialog-backdrop" onMouseDown={(event) => { if (!isSaving && event.target === event.currentTarget) { setDialog(''); releasePreview(); setSelectedFile(null) } }}>
        <section className="photo-dialog" role="dialog" aria-modal="true" aria-labelledby="photo-dialog-title">
          {dialog === 'menu' && <>
            <h2 id="photo-dialog-title">Profile photo</h2>
            <button type="button" className="photo-dialog-action" onClick={openFilePicker}>Change Profile Photo</button>
            <button type="button" className="photo-dialog-action photo-remove-action" onClick={() => setDialog('remove')} disabled={!photo}>Remove Profile Photo</button>
            {message && <p className="photo-dialog-message" role="alert">{message}</p>}
            <button type="button" className="photo-dialog-cancel" onClick={() => { setDialog(''); releasePreview(); setSelectedFile(null) }}>Cancel</button>
          </>}
          {dialog === 'preview' && <>
            <h2 id="photo-dialog-title">Preview profile photo</h2>
            <img className="photo-preview-image" src={preview} alt="Selected profile preview" />
            <div className="photo-dialog-buttons">
              <button type="button" className="button button-outline" onClick={() => { setDialog(''); releasePreview(); setSelectedFile(null) }}>Cancel</button>
              <button type="button" className="button button-primary" onClick={savePhoto} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Photo'}</button>
            </div>
            {message && <p className="photo-dialog-message" role="alert">{message}</p>}
          </>}
          {dialog === 'remove' && <>
            <h2 id="photo-dialog-title">Remove Profile Photo</h2>
            <p>Are you sure you want to remove your profile photo?</p>
            <div className="photo-dialog-buttons">
              <button type="button" className="button button-outline" onClick={() => setDialog('menu')}>Cancel</button>
              <button type="button" className="button button-primary photo-confirm-remove" onClick={removePhoto} disabled={isSaving}>{isSaving ? 'Removing...' : 'Remove'}</button>
            </div>
            {message && <p className="photo-dialog-message" role="alert">{message}</p>}
          </>}
        </section>
      </div>}
    </div>
  )
}

export default ProfilePhotoPicker
