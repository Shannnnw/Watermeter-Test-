import bearDoctor from '@/assets/avatars/bear-doctor.jpg'

const AVATAR_IMAGES = {
  'bear-doctor': bearDoctor
}

export function avatarImage(id) {
  return AVATAR_IMAGES[id] || ''
}
