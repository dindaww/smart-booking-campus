// Presentation-only sample data. Replace this source with API services once
// the Laravel endpoints and response contract are available.
export const previewRooms = [
  {
    id: 1,
    name: 'Smart Classroom A',
    code: 'R-201',
    type: 'Classroom',
    building: 'Building A',
    floor: '2nd Floor',
    location: 'North Campus · Building A',
    capacity: 40,
    description: 'A bright, flexible learning space for lectures, workshops, and group presentations.',
    facilities: ['Projector', 'Wi-Fi', 'AC', 'Whiteboard'],
    image: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=1100&auto=format&fit=crop&q=85',
    schedule: [
      { start: '08:00', end: '09:30', status: 'approved', title: 'Lecture · Informatics' },
      { start: '10:00', end: '11:30', status: 'pending', title: 'Pending request' },
      { start: '13:00', end: '15:00', status: 'approved', title: 'Project workshop' },
    ],
  },
  {
    id: 2,
    name: 'Collaboration Room B',
    code: 'M-105',
    type: 'Meeting Room',
    building: 'Building B',
    floor: '1st Floor',
    location: 'Central Campus · Building B',
    capacity: 16,
    description: 'A focused room for student organizations, consultations, and small team meetings.',
    facilities: ['Display Screen', 'Wi-Fi', 'AC', 'Whiteboard'],
    image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=1100&auto=format&fit=crop&q=85',
    schedule: [
      { start: '09:00', end: '10:00', status: 'approved', title: 'Faculty meeting' },
      { start: '13:30', end: '14:30', status: 'pending', title: 'Pending request' },
    ],
  },
  {
    id: 3,
    name: 'Computer Laboratory',
    code: 'LAB-302',
    type: 'Laboratory',
    building: 'Building C',
    floor: '3rd Floor',
    location: 'South Campus · Building C',
    capacity: 32,
    description: 'A practical lab equipped for coding sessions, demonstrations, and digital projects.',
    facilities: ['Computers', 'Projector', 'Wi-Fi', 'AC'],
    image: 'https://images.unsplash.com/photo-1581093458791-9d42e3c4f5c5?w=1100&auto=format&fit=crop&q=85',
    schedule: [
      { start: '08:00', end: '12:00', status: 'approved', title: 'Computer lab class' },
      { start: '14:00', end: '16:00', status: 'approved', title: 'Practicum' },
    ],
  },
  {
    id: 4,
    name: 'Library Discussion Room',
    code: 'LIB-02',
    type: 'Meeting Room',
    building: 'Library',
    floor: '2nd Floor',
    location: 'Main Library · 2nd Floor',
    capacity: 10,
    description: 'A quiet room for collaborative study and small academic discussions.',
    facilities: ['Whiteboard', 'Wi-Fi', 'AC'],
    image: 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=1100&auto=format&fit=crop&q=85',
    schedule: [{ start: '11:00', end: '12:00', status: 'approved', title: 'Study group' }],
  },
]

export const previewBookings = [
  {
    id: 'SCB-2026-0142',
    roomId: 1,
    room: 'Smart Classroom A',
    date: '2026-11-26',
    start: '10:00',
    end: '11:30',
    purpose: 'Project presentation',
    status: 'Pending',
    createdAt: '2026-11-22',
  },
  {
    id: 'SCB-2026-0138',
    roomId: 2,
    room: 'Collaboration Room B',
    date: '2026-11-20',
    start: '13:00',
    end: '14:00',
    purpose: 'Student organization meeting',
    status: 'Approved',
    createdAt: '2026-11-18',
  },
  {
    id: 'SCB-2026-0121',
    roomId: 3,
    room: 'Computer Laboratory',
    date: '2026-11-12',
    start: '09:00',
    end: '11:00',
    purpose: 'Programming workshop',
    status: 'Rejected',
    createdAt: '2026-11-10',
    rejectionReason: 'Room reserved for a faculty practicum.',
  },
]

export const formatDate = (date) => {
  if (!date) return 'No date selected'

  return new Intl.DateTimeFormat('en-US', { dateStyle: 'long' }).format(
    new Date(`${date}T00:00:00`),
  )
}
