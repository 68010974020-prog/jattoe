import { tr } from '../i18n'
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { CommunitySetup } from '../types'
import { communityService } from '../services/communityService'
import { useActorId } from '../store/authStore'
import { useDesigner } from '../store/designerStore'
import { toast } from '../store/toastStore'
import { cloneItems } from './items'
import { sanitizeRoom } from './room'
import { trackEvent } from './analytics'

/** Like / bookmark / remix actions for a community setup, persisted in localStorage. */
export function useSetupActions(setup: CommunitySetup | null) {
  const actorId = useActorId()
  const nav = useNavigate()
  const [, force] = useState(0)
  const rerender = useCallback(() => force((n) => n + 1), [])

  if (!setup) return null
  const liked = communityService.isLiked(actorId, setup.id)
  const bookmarked = communityService.isBookmarked(actorId, setup.id)

  return {
    liked,
    bookmarked,
    likes: communityService.likeCount(setup),
    comments: communityService.commentCount(setup.id),
    toggleLike: () => {
      communityService.toggleLike(actorId, setup.id)
      rerender()
    },
    toggleBookmark: () => {
      const on = communityService.toggleBookmark(actorId, setup.id)
      toast(on ? tr('บันทึกไว้ในบุ๊กมาร์กแล้ว') : tr('นำออกจากบุ๊กมาร์กแล้ว'), 'info')
      rerender()
    },
    /** Copy the setup into the designer; the original setup is never modified. */
    remix: () => {
      useDesigner.getState().loadItems(cloneItems(setup.items), { designId: null, designName: `Remix: ${setup.title}`, room: sanitizeRoom(setup.room) })
      toast(tr('Remix "{0}" ไปที่ Designer แล้ว', setup.title))
      trackEvent('remix', setup.title)
      nav('/designer')
    },
  }
}
