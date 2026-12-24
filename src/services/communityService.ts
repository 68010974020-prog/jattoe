import { tr } from '../i18n'
import { SAMPLE_SETUPS } from '../data/setups'
import type { Comment, CommunitySetup, Design } from '../types'
import { uid } from '../lib/items'
import { delay, read, write } from './storage'

/**
 * Community data: seeded sample setups + setups users publish, with likes, bookmarks and
 * comments kept in localStorage. Supabase later: tables `setups`, `likes`, `bookmarks`, `comments`.
 */
const LIKES = 'likes' // Record<actorId, setupId[]>
const BOOKMARKS = 'bookmarks' // Record<actorId, setupId[]>
const COMMENTS = 'comments' // Comment[]
const PUBLISHED = 'published' // CommunitySetup[]

type ListMap = Record<string, string[]>

const toggleIn = (key: string, actorId: string, setupId: string): boolean => {
  const map = read<ListMap>(key, {})
  const list = map[actorId] ?? []
  const on = !list.includes(setupId)
  map[actorId] = on ? [...list, setupId] : list.filter((x) => x !== setupId)
  write(key, map)
  return on
}

const countAll = (key: string, setupId: string) =>
  Object.values(read<ListMap>(key, {})).filter((l) => l.includes(setupId)).length

export const communityService = {
  async list(): Promise<CommunitySetup[]> {
    await delay()
    return [...read<CommunitySetup[]>(PUBLISHED, []), ...SAMPLE_SETUPS]
  },

  async get(id: string): Promise<CommunitySetup | null> {
    await delay(80)
    return [...read<CommunitySetup[]>(PUBLISHED, []), ...SAMPLE_SETUPS].find((s) => s.id === id) ?? null
  },

  async publish(design: Design, creator: string, creatorId: string, description: string): Promise<CommunitySetup> {
    await delay()
    const setup: CommunitySetup = {
      id: uid('setup'),
      title: design.name,
      creator,
      creatorId,
      style: 'Minimal',
      description: description.trim() || tr('เซ็ตอัปจากผู้ใช้ JATTOE'),
      items: design.items,
      room: design.room,
      baseLikes: 0,
      createdAt: Date.now(),
    }
    write(PUBLISHED, [setup, ...read<CommunitySetup[]>(PUBLISHED, [])])
    return setup
  },

  likeCount: (s: CommunitySetup) => s.baseLikes + countAll(LIKES, s.id),
  isLiked: (actorId: string, setupId: string) => (read<ListMap>(LIKES, {})[actorId] ?? []).includes(setupId),
  isBookmarked: (actorId: string, setupId: string) => (read<ListMap>(BOOKMARKS, {})[actorId] ?? []).includes(setupId),
  toggleLike: (actorId: string, setupId: string) => toggleIn(LIKES, actorId, setupId),
  toggleBookmark: (actorId: string, setupId: string) => toggleIn(BOOKMARKS, actorId, setupId),
  bookmarkedIds: (actorId: string) => read<ListMap>(BOOKMARKS, {})[actorId] ?? [],

  comments(setupId: string): Comment[] {
    return read<Comment[]>(COMMENTS, [])
      .filter((c) => c.setupId === setupId)
      .sort((a, b) => a.createdAt - b.createdAt)
  },
  commentCount: (setupId: string) => read<Comment[]>(COMMENTS, []).filter((c) => c.setupId === setupId).length,

  async addComment(setupId: string, authorId: string, authorName: string, text: string): Promise<Comment> {
    await delay(100)
    const t = text.trim()
    if (!t) throw new Error(tr('กรุณาพิมพ์ความคิดเห็น'))
    const c: Comment = { id: uid('c'), setupId, authorId, authorName, text: t.slice(0, 500), createdAt: Date.now() }
    write(COMMENTS, [...read<Comment[]>(COMMENTS, []), c])
    return c
  },

  async deleteComment(id: string, authorId: string): Promise<void> {
    write(COMMENTS, read<Comment[]>(COMMENTS, []).filter((c) => !(c.id === id && c.authorId === authorId)))
  },
}
