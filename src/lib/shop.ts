import { getProduct } from '../data/catalog'

/**
 * Links to real products in online shops. These are search links (not fixed product pages),
 * so they never go stale and always show current listings and real prices from the shop.
 */
export function shopKeyword(x: { productId?: string; id?: string; name: string; shop?: string }) {
  if (x.shop) return x.shop
  const p = getProduct(x.productId ?? x.id ?? '')
  return p ? p.shop ?? p.name : x.name
}

export const shopeeUrl = (q: string) => `https://shopee.co.th/search?keyword=${encodeURIComponent(q)}`
export const lazadaUrl = (q: string) => `https://www.lazada.co.th/catalog/?q=${encodeURIComponent(q)}`
