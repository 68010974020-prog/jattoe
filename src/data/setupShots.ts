/**
 * 3D pictures of the sample rooms, rendered ahead of time into public/setups/<key>.webp so cards
 * show them at once instead of rendering in the visitor's browser. Named by shotKey (a fingerprint
 * of the room's items): if a sample room changes, its key changes and the card renders live again
 * until the picture is re-made. Raise ?v= below when pictures are re-made under the same name.
 */
export const STATIC_SHOTS = new Set(['28-hqj36o', '23-1w8im17', '26-jw5shx', '21-18e487v', '24-1o2xaj1', '28-i0w24q', '32-tqkb9f', '31-46ea4u', '32-niem6y', '23-1pou37c'])

export const staticShotUrl = (key: string) => (STATIC_SHOTS.has(key.replace(':', '-')) ? `/setups/${key.replace(':', '-')}.webp?v=2` : undefined)
