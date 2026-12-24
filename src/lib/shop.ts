import { getProduct, similarProduct } from '../data/catalog'
import { lang, tr } from '../i18n'

/**
 * Links to real products in online shops. These are search links (not fixed product pages),
 * so they never go stale and always show current listings and real prices from the shop.
 */
export function shopKeyword(x: { productId?: string; id?: string; name: string; shop?: string }) {
  const p = getProduct(x.productId ?? x.id ?? '')
  return similarProduct(x.shop ? x : (p ?? x)) ?? tr(p?.name ?? x.name)
}

/** Amazon store and page language for each site language. */
const AMAZON: Record<string, [string, string?]> = { en: ['com'], zh: ['com', 'zh_CN'], ko: ['com', 'ko_KR'], ja: ['co.jp'], es: ['es'] }
export function amazonUrl(q: string) {
  const [tld, language] = AMAZON[lang()] ?? AMAZON.en
  return `https://www.amazon.${tld}/s?k=${encodeURIComponent(q)}${language ? `&language=${language}` : ''}`
}

export const shopeeUrl = (q: string) => `https://shopee.co.th/search?keyword=${encodeURIComponent(q)}`
export const lazadaUrl = (q: string) => `https://www.lazada.co.th/catalog/?q=${encodeURIComponent(q)}`

export interface Shop { id: string; label: string; color: string; url: (q: string) => string }
const SHOPEE: Shop = { id: 'shopee', label: 'Shopee', color: '#ee4d2d', url: shopeeUrl }
const LAZADA: Shop = { id: 'lazada', label: 'Lazada', color: '#0f146d', url: lazadaUrl }
const AMAZON_SHOP: Shop = { id: 'amazon', label: 'Amazon', color: '#232f3e', url: amazonUrl }
/** Shops for desk equipment: Thai shops on the Thai site, Amazon elsewhere. */
export const deskShops = (): Shop[] => (lang() === 'th' ? [SHOPEE, LAZADA] : [AMAZON_SHOP])
/** Shops for PC parts. */
export const pcShops = (thai: Shop[]): Shop[] => (lang() === 'th' ? [SHOPEE, LAZADA, ...thai] : [AMAZON_SHOP])
