import { getZAI } from '@/lib/zai'
import { NextRequest, NextResponse } from 'next/server'

interface ScrapeResult {
  title: string
  price: number | null
  originalPrice: number | null
  currency: string
  brand: string | null
  store: string | null
  description: string | null
  images: string[]
  sizeGuide: string | null
  sizeGuideImageUrls: string[]
  category: string
  color: string | null
}

// ============ URL HELPERS ============

function extractSlugFromUrl(url: string): string {
  try {
    const parsed = new URL(url)
    const pathParts = parsed.pathname.split('/').filter(Boolean)
    // For MercadoLibre: /MLA-12345-title-slug -> extract the title part
    const lastPart = pathParts[pathParts.length - 1] || ''
    // Remove ID prefix like MLA-12345-
    const withoutId = lastPart.replace(/^[A-Z]+-\d+-/, '')
    return withoutId.replace(/[-_]/g, ' ').replace(/\.\w+$/, '').toLowerCase()
  } catch {
    return ''
  }
}

function extractStoreFromUrl(url: string): string {
  try {
    const hostname = new URL(url).hostname.replace('www.', '')
    const storeMap: Record<string, string> = {
      'mercadolibre.com.ar': 'MercadoLibre',
      'tiendanube.com': 'TiendaNube',
      'mitiendanube.com': 'TiendaNube',
      'midway.com.ar': 'Midway',
      'zara.com': 'Zara',
      'nike.com': 'Nike',
      'adidas.com.ar': 'Adidas',
      'puma.com': 'Puma',
      'c-and.com': 'C&A',
      'falabella.com.ar': 'Falabella',
      'hm.com': 'H&M',
      'garbarino.com': 'Garbarino',
      'fravega.com': 'Frávega',
      'recursosforcos.com.ar': 'Recursos Forcos',
      'dexter.com.ar': 'Dexter',
      'moovsports.com.ar': 'Moov',
      'sportline.com.ar': 'Sportline',
      'openports.com.ar': 'Open Sports',
      'stockcenter.com': 'Stock Center',
      'ripley.com.ar': 'Ripley',
      'liverpool.com.mx': 'Liverpool',
    }
    for (const [domain, name] of Object.entries(storeMap)) {
      if (hostname.includes(domain)) return name
    }
    // For mitiendanube stores like tienda.mitiendanube.com
    if (hostname.includes('mitiendanube')) return 'TiendaNube'
    const parts = hostname.split('.')
    return parts[0].charAt(0).toUpperCase() + parts[0].slice(1)
  } catch {
    return 'Desconocido'
  }
}

function isTiendaNube(url: string): boolean {
  return url.includes('tiendanube') || url.includes('mitiendanube')
}

function isMercadoLibre(url: string): boolean {
  return url.includes('mercadolibre')
}

// ============ META EXTRACTION ============

function extractDescriptionFromHtml(html: string): string | null {
  const patterns = [
    /<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i,
    /<meta\s+content=["']([^"']+)["']\s+name=["']description["']/i,
    /<meta\s+property=["']og:description["']\s+content=["']([^"']+)["']/i,
    /<meta\s+content=["']([^"']+)["']\s+property=["']og:description["']/i,
  ]
  for (const pattern of patterns) {
    const match = html.match(pattern)
    if (match?.[1]) return match[1].trim()
  }
  return null
}

// ============ IMAGE URL UTILITIES ============

function isAbsoluteUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://') || url.startsWith('//')
}

function resolveUrl(url: string, baseUrl: string): string {
  // Unescape JSON-encoded slashes
  let clean = url.replace(/\\\//g, '/')
  if (clean.startsWith('//')) return `https:${clean}`
  if (isAbsoluteUrl(clean)) return clean
  try {
    return new URL(clean, baseUrl).href
  } catch {
    return clean
  }
}

function upgradeTiendaNubeThumbnail(url: string): string {
  // TiendaNube thumbnails: -200-200.jpg -> -1024-1024.jpg
  // Also handle: -240, -480, -240-0.webp etc
  let result = url
  // Pattern 1: -NNNxNNN.ext (e.g. -200-200.jpg)
  result = result.replace(/-\d+-\d+(\.(?:jpg|jpeg|png|webp))/i, '-1024-1024$1')
  // Pattern 2: -NNN-0.ext (e.g. -240-0.webp, -480-0.webp) - TiendaNube responsive format
  result = result.replace(/-(?:240|480|100|200|50|75|150|320|640|80|160|1024)-0(\.(?:jpg|jpeg|png|webp))?$/i, '-1024-1024.webp')
  // Pattern 3: -NNN at end of URL (e.g. -240, -480) without extension
  result = result.replace(/-(?:240|480|100|200|50|75|150|320|640|80|160)(?:\.(?:jpg|jpeg|png|webp))?$/i, '-1024-1024.webp')
  return result
}

function isExcludedImage(url: string): boolean {
  const lower = url.toLowerCase()
  const excludePatterns = [
    // Navigation & UI
    'logo', 'icon', 'sprite', 'pixel', '1x1', 'spacer', 'arrow', 'chevron',
    'close', 'menu', 'hamburger', 'loader', 'loading', 'spinner',
    // Social & sharing
    'social', 'share', 'whatsapp', 'instagram', 'facebook', 'tiktok',
    'twitter', 'youtube', 'pinterest', 'linkedin',
    // Payment & trust
    'payment', 'visa', 'mastercard', 'amex', 'paypal', 'mercadopago',
    'secure', 'badge', 'certif', 'trust', 'ssl',
    // Banners & marketing
    'banner', 'newsletter', 'popup', 'modal', 'overlay',
    // Related products (CRITICAL - these are NOT the product)
    'related', 'crossell', 'cross-sell', 'recommend', 'upsell', 'also-buy',
    'similar', 'otras', 'sugerido', 'recomend', 'quien', 'tambien',
    // Cart & empty states
    'cart-empty', 'empty-cart', 'no-image', 'thumb-default', 'placeholder',
    // Flags & misc
    'flag', 'avatar', 'emoji', 'sticker', 'favicon', 'credit-card',
    // Store assets
    'header-bg', 'footer-bg', 'background', 'watermark',
    // Common CDN patterns for non-product images
    '/assets/', '/static/', '/icons/', '/sprites/',
  ]
  return excludePatterns.some(p => lower.includes(p))
}

function isProductImageUrl(url: string): boolean {
  const lower = url.toLowerCase()
  // Strong signals that an image belongs to the product
  const productSignals = [
    '/products/', '/product/', '/p/', '/articulos/', '/imagenes/productos/',
    '/catalog/', '/item/', '/sku/',
  ]
  return productSignals.some(s => lower.includes(s))
}

// ============ IMAGE BASE KEY (DEDUPLICATION) ============
// Extracts a canonical key from a URL so that images that are the same
// photo but served at different sizes/formats get the same key.
// e.g. "img_5657-1024-1024.jpg" and "img_5657-480-0.webp" both become "img_5657"

function getImageBaseKey(url: string): string {
  try {
    const pathname = new URL(url).pathname
    // Get the filename (last segment)
    const parts = pathname.split('/')
    const filename = parts[parts.length - 1] || ''
    // Remove size suffixes like -1024-1024, -200-200, -NNN-0, -NNNxNNN
    let base = filename
      .replace(/-\d+-\d+(?=\.|$)/i, '') // -1024-1024 or -200-200
      .replace(/-\d+-0(?=\.|$)/i, '')     // -480-0 or -240-0
      .replace(/-\d+x\d+(?=\.|$)/i, '')  // -1024x1024
    // Remove file extension
    base = base.replace(/\.(?:jpg|jpeg|png|webp|avif|gif)$/i, '')
    return base.toLowerCase()
  } catch {
    return url.toLowerCase()
  }
}

// For a group of URLs sharing the same base key, pick the best one.
// Prefer: 1024x1024 size, then webp format, then first occurrence.
function pickBestUrl(urls: string[]): string {
  if (urls.length <= 1) return urls[0] || ''

  // Score each URL
  let best = urls[0]
  let bestScore = -1
  for (const u of urls) {
    let score = 0
    const lower = u.toLowerCase()
    // Prefer 1024-1024 (highest resolution we upgrade to)
    if (lower.includes('-1024-1024')) score += 10
    // Prefer webp (modern format)
    if (lower.endsWith('.webp')) score += 3
    // Prefer .jpg over other legacy formats
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) score += 1
    // Penalize small sizes
    if (/-\d{2,3}-\d{2,3}/.test(lower) && !lower.includes('-1024-1024')) score -= 5
    if (score > bestScore) {
      bestScore = score
      best = u
    }
  }
  return best
}

// Deduplicate an array of image URLs by their base key, keeping the best URL per group.
function deduplicateByBaseKey(images: string[]): string[] {
  const groups = new Map<string, string[]>()
  const order: string[] = [] // preserve first-seen order of base keys

  for (const url of images) {
    const key = getImageBaseKey(url)
    if (!groups.has(key)) {
      groups.set(key, [])
      order.push(key)
    }
    groups.get(key)!.push(url)
  }

  return order.map(key => pickBestUrl(groups.get(key)!))
}

// ============ JS-DATA EXTRACTION (CRITICAL) ============
// Many stores embed product data in <script> tags as JSON objects
// This is the MOST RELIABLE way to get product images

interface ExtractedJsData {
  images: string[]
  variantImageBasenames: Set<string>
  sizeGuideText: string | null
}

function extractFromJsData(html: string, url: string): ExtractedJsData {
  const result: ExtractedJsData = {
    images: [],
    variantImageBasenames: new Set(),
    sizeGuideText: null,
  }

  // Strategy 1: TiendaNube-specific patterns
  if (isTiendaNube(url)) {
    // TiendaNube stores product variants with image_url in the HTML
    // Pattern: "image_url":"https://..." 
    const tnVariantPattern = /"image_url"\s*:\s*"([^"]+)"/gi
    let m: RegExpExecArray | null
    while ((m = tnVariantPattern.exec(html)) !== null) {
      if (m[1]) {
        const imgUrl = upgradeTiendaNubeThumbnail(m[1])
        result.images.push(imgUrl)
        // Extract basename for filtering
        const parts = m[1].split('/')
        const filename = parts[parts.length - 1]?.replace(/\.[^.]+$/, '') || ''
        if (filename) result.variantImageBasenames.add(filename.toLowerCase())
      }
    }

    // TiendaNube also stores images in JS objects like:
    // var products = [{"images":[{"src":"..."}]}]
    // or window.product = {"images":[{"src":"..."}]}
    const tnImagesPattern = /"images"\s*:\s*\[([\s\S]*?)\]/gi
    while ((m = tnImagesPattern.exec(html)) !== null) {
      if (m[1]) {
        const srcPattern = /"src"\s*:\s*"([^"]+)"/gi
        let sm: RegExpExecArray | null
        while ((sm = srcPattern.exec(m[1]) ) !== null) {
          if (sm[1]) result.images.push(upgradeTiendaNubeThumbnail(sm[1]))
        }
      }
    }

    // TiendaNube: product images from the product slider/gallery ONLY
    // NOT from the full product container which includes related products
    const sliderPatterns = [
      // The product-slider-container or product image container
      /<div[^>]*(?:id=["'][^"']*(?:product-slider|product-image|product-gallery|single-product)[^"']*|class=["'][^"']*(?:product-slider|product-gallery|js-product-image|product-images|js-product-slider)[^"']*)[^>]*>/i,
      // Broader container as fallback
      /<div[^>]*class=["'][^"']*(?:js-product-container|product-detail)[^"']*["'][^>]*>/i,
    ]
    let productSection = ''
    for (const cp of sliderPatterns) {
      const cm = cp.exec(html)
      if (cm) {
        let section = html.substring(cm.index, cm.index + 30000)
        // Trim at related products or product listing section
        const cutPatterns = [
          /<div[^>]*(?:id=["'][^"']*related|class=["'][^"']*related)/i,
          /<div[^>]*class=["'][^"']*(?:products-section|product-listing|product-grid|item-products)/i,
          /<section[^>]*class=["'][^"']*(?:related|crossell|upsell)/i,
        ]
        for (const cutP of cutPatterns) {
          const cutMatch = section.search(cutP)
          if (cutMatch > 0) {
            section = section.substring(0, cutMatch)
          }
        }
        productSection = section
        break
      }
    }

    if (!productSection) {
      // Fallback: use full html but it may include related products
      productSection = html
    }

    // Extract from src and data-src (single URLs)
    const tnSrcPattern = /(?:src|data-src)=["']([^"']*(?:\/products\/|\/archivo\/productos\/)[^"']*)["']/gi
    while ((m = tnSrcPattern.exec(productSection)) !== null) {
      if (m[1] && !isExcludedImage(m[1])) {
        result.images.push(upgradeTiendaNubeThumbnail(m[1]))
      }
    }

    // Extract from data-srcset (multiple URLs) - need special handling
    const tnSrcsetPattern = /data-srcset=["']([^"']+)["']/gi
    let ssm: RegExpExecArray | null
    while ((ssm = tnSrcsetPattern.exec(productSection)) !== null) {
      if (ssm[1]) {
        const entries = ssm[1].split(',')
        for (const entry of entries) {
          const imgUrl = entry.trim().split(/\s+/)[0]
          if (imgUrl && /\/products\//i.test(imgUrl) && !isExcludedImage(imgUrl)) {
            result.images.push(upgradeTiendaNubeThumbnail(imgUrl))
          }
        }
      }
    }

    // Also extract from data-variants attribute which contains image_url for each variant
    const dataVariantsMatch = html.match(/data-variants=["']([^"']{0,50000})["']/i)
    if (dataVariantsMatch?.[1]) {
      const decoded = dataVariantsMatch[1].replace(/&quot;/g, '"')
      const variantUrlPattern = /"image_url"\s*:\s*"([^"]+)"/gi
      let vm: RegExpExecArray | null
      while ((vm = variantUrlPattern.exec(decoded)) !== null) {
        if (vm[1]) {
          const cleanUrl = vm[1].replace(/\\\//g, '/')
          result.images.push(upgradeTiendaNubeThumbnail(cleanUrl))
        }
      }
    }
  }

  // Strategy 2: MercadoLibre-specific patterns
  if (isMercadoLibre(url)) {
    // ML stores gallery in: "gallery":[{"id":"...","alt":"...","url":"..."}]
    const mlGalleryPattern = /"gallery"\s*:\s*\[([\s\S]*?)\]/gi
    let m: RegExpExecArray | null
    while ((m = mlGalleryPattern.exec(html)) !== null) {
      if (m[1]) {
        const urlPattern = /"url"\s*:\s*"([^"]+)"/gi
        let um: RegExpExecArray | null
        while ((um = urlPattern.exec(m[1])) !== null) {
          if (um[1]) result.images.push(um[1].replace(/-[A-Z]\.(?:jpg|jpeg|png|webp)/i, '-F.$1'))
        }
      }
    }

    // ML also has: "pictures":[{"url":"..."}]
    const mlPicturesPattern = /"pictures"\s*:\s*\[([\s\S]*?)\]/gi
    while ((m = mlPicturesPattern.exec(html)) !== null) {
      if (m[1]) {
        const urlPattern = /"url"\s*:\s*"([^"]+)"/gi
        let um: RegExpExecArray | null
        while ((um = urlPattern.exec(m[1])) !== null) {
          if (um[1]) result.images.push(um[1])
        }
      }
    }
  }

  // Strategy 3: Generic JS product data patterns
  // Only run these if we don't already have images from store-specific extraction
  // For TiendaNube, the container-based extraction is reliable enough
  if (result.images.length < 2) {
  // Many stores use: window.product, productData, __INITIAL_STATE__, etc.
  const genericPatterns = [
    // "images":[{"url":"..."}] or "images":["..."]
    /"images"\s*:\s*\[([\s\S]*?)\]/gi,
    // "productImages":["..."]
    /"productImages"\s*:\s*\[([\s\S]*?)\]/gi,
    // "gallery":[{"url":"...","src":"..."}]
    /"gallery"\s*:\s*\[([\s\S]*?)\]/gi,
    // "photos":["..."] or "photos":[{"url":"..."}]
    /"photos"\s*:\s*\[([\s\S]*?)\]/gi,
    // "media":[{"url":"..."}] 
    /"media"\s*:\s*\[([\s\S]*?)\]/gi,
    // Shopify: "featured_image":"..." and "images":["..."]
    /"featured_image"\s*:\s*"([^"]+)"/gi,
    // WooCommerce: "images":[{"src":"..."}]
    /"images"\s*:\s*\[([\s\S]*?)\]/gi,
  ]

  for (const pattern of genericPatterns) {
    let m: RegExpExecArray | null
    // Reset regex
    pattern.lastIndex = 0
    while ((m = pattern.exec(html)) !== null) {
      if (m[0]) {
        // Try to extract URLs from the matched block
        const urlPatterns = [
          /"url"\s*:\s*"([^"]+)"/gi,
          /"src"\s*:\s*"([^"]+)"/gi,
          /"image"\s*:\s*"([^"]+)"/gi,
          /"image_url"\s*:\s*"([^"]+)"/gi,
          /"source"\s*:\s*"([^"]+)"/gi,
        ]
        for (const up of urlPatterns) {
          let um: RegExpExecArray | null
          while ((um = up.exec(m[0])) !== null) {
            if (um[1] && !isExcludedImage(um[1])) {
              const resolved = resolveUrl(um[1], url)
              if (isTiendaNube(url)) {
                result.images.push(upgradeTiendaNubeThumbnail(resolved))
              } else {
                result.images.push(resolved)
              }
            }
          }
        }
        // Also try to find plain string URLs in arrays
        const plainUrlPattern = /"(https?:\/\/[^"]*\.(?:jpg|jpeg|png|webp|avif)[^"]*)"/gi
        let pm: RegExpExecArray | null
        while ((pm = plainUrlPattern.exec(m[0])) !== null) {
          if (pm[1] && !isExcludedImage(pm[1])) {
            const resolved = resolveUrl(pm[1], url)
            if (isTiendaNube(url)) {
              result.images.push(upgradeTiendaNubeThumbnail(resolved))
            } else {
              result.images.push(resolved)
            }
          }
        }
      }
    }
  }
  } // end if (result.images.length < 2)

  // Strategy 4: JSON-LD structured data
  const jsonLdPattern = /<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  let jm: RegExpExecArray | null
  while ((jm = jsonLdPattern.exec(html)) !== null) {
    try {
      const json = JSON.parse(jm[1])
      // Product type JSON-LD
      if (json['@type'] === 'Product' || json.image || json.offers) {
        if (json.image) {
          const extractImg = (img: unknown) => {
            if (typeof img === 'string') result.images.push(resolveUrl(img, url))
            else if (typeof img === 'object' && img !== null) {
              if ('url' in (img as Record<string, unknown>)) result.images.push(resolveUrl((img as {url: string}).url, url))
              if ('contentUrl' in (img as Record<string, unknown>)) result.images.push(resolveUrl((img as {contentUrl: string}).contentUrl, url))
            }
          }
          if (Array.isArray(json.image)) json.image.forEach(extractImg)
          else extractImg(json.image)
        }
      }
    } catch { /* skip invalid JSON-LD */ }
  }

  // Strategy 5: Look for size guide in JS data
  // Some stores embed it as: "size_chart": {...}, "size_guide": "..."
  const sizeGuidePatterns = [
    /"size_chart"\s*:\s*[{"]([\s\S]*?)(?=\}\s*[,}])/gi,
    /"size_guide"\s*:\s*"([^"]+)"/gi,
    /"sizeGuide"\s*:\s*"([^"]+)"/gi,
    /"measurement_chart"\s*:\s*[{"]([\s\S]*?)(?=\}\s*[,}])/gi,
  ]
  for (const sp of sizeGuidePatterns) {
    let sm: RegExpExecArray | null
    while ((sm = sp.exec(html)) !== null) {
      if (sm[1]) {
        result.sizeGuideText = sm[1].replace(/\\"/g, '"').replace(/\\n/g, '\n')
      }
    }
  }

  return result
}

// ============ PRODUCT IMAGE EXTRACTION (MAIN) ============

function extractProductImages(html: string, url: string, jsData: ExtractedJsData): { images: string[]; sizeGuideImageUrls: string[] } {
  const slug = extractSlugFromUrl(url)
  const sizeGuideImageUrls: string[] = []
  const allCandidates = new Map<string, number>() // url -> priority score

  // === PRIORITY 1: JS-extracted data (most reliable) ===
  for (const img of jsData.images) {
    if (!isExcludedImage(img)) {
      allCandidates.set(img, (allCandidates.get(img) || 0) + 10)
    }
  }

  // For TiendaNube: the JS-extracted data is already from the product container only.
  // Don't add more images from the full page, as they'll be from related products.
  // We can trust the JS data completely.
  if (isTiendaNube(url) && allCandidates.size > 0) {
    console.log('[SCRAPE] TiendaNube early exit: allCandidates size =', allCandidates.size)
    // Deduplicate by exact URL first, then by base key to remove same-image variants
    const exactUnique = [...new Set(allCandidates.keys())]
    const uniqueImages = deduplicateByBaseKey(exactUnique)
    console.log('[SCRAPE] TiendaNube dedup: exact unique =', exactUnique.length, 'base-key unique =', uniqueImages.length)
    // Also check for size guide images among JS data
    for (const img of jsData.images) {
      if (isLikelySizeGuideImage(img)) {
        sizeGuideImageUrls.push(img)
      }
    }
    return {
      images: uniqueImages.slice(0, 10),
      sizeGuideImageUrls,
    }
  }
  console.log('[SCRAPE] Not TiendaNube or no candidates: isTN=', isTiendaNube(url), 'candidates=', allCandidates.size)

  // === PRIORITY 2: og:image / twitter:image (usually the main product image) ===
  const headMatch = html.match(/<head[\s\S]*?<\/head>/i)
  const headHtml = headMatch?.[0] || ''
  const ogPatterns = [
    /<meta\s+(?:property|name)=["']og:image["']\s+content=["']([^"']+)["']/gi,
    /<meta\s+content=["']([^"']+)["']\s+(?:property|name)=["']og:image["']/gi,
    /<meta\s+(?:property|name)=["']twitter:image["']\s+content=["']([^"']+)["']/gi,
    /<meta\s+content=["']([^"']+)["']\s+(?:property|name)=["']twitter:image["']/gi,
  ]
  for (const pattern of ogPatterns) {
    let m: RegExpExecArray | null
    while ((m = pattern.exec(headHtml)) !== null) {
      if (m[1] && !isExcludedImage(m[1])) {
        const resolved = resolveUrl(m[1], url)
        allCandidates.set(resolved, (allCandidates.get(resolved) || 0) + 8)
      }
    }
  }

  // === PRIORITY 3: Images within the PRODUCT CONTAINER only ===
  // Try multiple container detection strategies
  const containerSelectors = [
    // Generic product containers
    { pattern: /<div[^>]*id=["']([^"']*product[^"']*)["'][^>]*>/gi, type: 'id' },
    { pattern: /<div[^>]*class=["']([^"']*(?:product-container|product-detail|product-info|product-single|product-view|product-page|product-gallery|product-slider|js-product)[^"']*)["'][^>]*>/gi, type: 'class' },
    { pattern: /<section[^>]*class=["']([^"']*product[^"']*)["'][^>]*>/gi, type: 'class' },
    // TiendaNube specific
    { pattern: /<div[^>]*class=["']([^"']*(?:js-product-container|product-slider|product-images|slider-container)[^"']*)["'][^>]*>/gi, type: 'class' },
    { pattern: /<div[^>]*data-product-id/gi, type: 'data' },
    // Nike/Adidas specific
    { pattern: /<div[^>]*class=["']([^"']*(?:product-image|image-gallery|gallery-container|media-gallery)[^"']*)["'][^>]*>/gi, type: 'class' },
    // MercadoLibre specific
    { pattern: /<div[^>]*class=["']([^"']*(?:ui-pdp-gallery|gallery__container)[^"']*)["'][^>]*>/gi, type: 'class' },
  ]

  let productContainerHtml = ''
  for (const selector of containerSelectors) {
    selector.pattern.lastIndex = 0
    const match = selector.pattern.exec(html)
    if (match) {
      // Find the closing tag for this container
      const startIndex = match.index
      // Get a chunk of HTML from this point (up to 50KB)
      productContainerHtml = html.substring(startIndex, startIndex + 50000)
      break
    }
  }

  if (productContainerHtml) {
    // Extract images from the product container with various attribute patterns
    const imgAttrPatterns = [
      // Standard image URLs with file extensions
      /(?:src|data-src)=["']([^"']*\.(?:jpg|jpeg|png|webp|avif)[^"']*)["']/gi,
      /data-srcset=["']([^"']*\.(?:jpg|jpeg|png|webp|avif)[^"']*)["']/gi,
      /data-zoom-image=["']([^"']+)["']/gi,
      /data-large-image=["']([^"']+)["']/gi,
      /data-full-image=["']([^"']+)["']/gi,
      /data-original=["']([^"']*\.(?:jpg|jpeg|png|webp|avif)[^"']*)["']/gi,
      /data-lazy=["']([^"']*\.(?:jpg|jpeg|png|webp|avif)[^"']*)["']/gi,
      // TiendaNube and similar: product image URLs that contain /products/ but may not have file extension
      /(?:src|data-src)=["']([^"']*\/products\/[^"']+)["']/gi,
      /data-srcset=["']([^"']*\/products\/[^"']+)["']/gi,
    ]

    for (const pattern of imgAttrPatterns) {
      let m: RegExpExecArray | null
      while ((m = pattern.exec(productContainerHtml)) !== null) {
        if (m[1] && !isExcludedImage(m[1])) {
          let resolved = resolveUrl(m[1], url)
          if (isTiendaNube(url)) resolved = upgradeTiendaNubeThumbnail(resolved)
          allCandidates.set(resolved, (allCandidates.get(resolved) || 0) + 5)
        }
      }
    }

    // Also extract from srcset (responsive images)
    const srcsetPattern = /srcset=["']([^"']+)["']/gi
    let sm: RegExpExecArray | null
    while ((sm = srcsetPattern.exec(productContainerHtml)) !== null) {
      if (sm[1]) {
        // srcset format: "url1 1x, url2 2x" or "url1 100w, url2 200w"
        const entries = sm[1].split(',')
        for (const entry of entries) {
          const imgUrl = entry.trim().split(/\s+/)[0]
          if (imgUrl && !isExcludedImage(imgUrl) && (/\.(?:jpg|jpeg|png|webp|avif)/i.test(imgUrl) || /\/products\//i.test(imgUrl))) {
            let resolved = resolveUrl(imgUrl, url)
            if (isTiendaNube(url)) resolved = upgradeTiendaNubeThumbnail(resolved)
            // Prefer the largest image (2x or highest width descriptor)
            const descriptor = entry.trim().split(/\s+/)[1] || ''
            const bonus = descriptor.includes('2x') || descriptor.includes('1024w') || descriptor.includes('1200w') ? 2 : 0
            allCandidates.set(resolved, (allCandidates.get(resolved) || 0) + 3 + bonus)
          }
        }
      }
    }

    // Extract from CSS background-image in product container
    const bgImgPattern = /background-image\s*:\s*url\(["']?([^"')]+\.(?:jpg|jpeg|png|webp|avif)[^"')]*?)["']?\)/gi
    let bm: RegExpExecArray | null
    while ((bm = bgImgPattern.exec(productContainerHtml)) !== null) {
      if (bm[1] && !isExcludedImage(bm[1])) {
        let resolved = resolveUrl(bm[1], url)
        if (isTiendaNube(url)) resolved = upgradeTiendaNubeThumbnail(resolved)
        allCandidates.set(resolved, (allCandidates.get(resolved) || 0) + 4)
      }
    }
  }

  // === COLLECT AND RANK ===
  let candidates = Array.from(allCandidates.entries())
    .map(([url, score]) => ({ url, score }))
    .filter(({ url }) => {
      if (!url || url.length < 10) return false
      if (url.startsWith('data:')) return false
      return true
    })
    .sort((a, b) => b.score - a.score)

  // === FILTERING: Only keep product images ===
  
  // Step 1: If we have variant basenames from JS data, try to filter by them
  // BUT only if the variant basenames cover most of our candidate images.
  // For TiendaNube, variant image_url only points to ONE variant's image,
  // while the product gallery contains ALL product images. So we should NOT
  // filter strictly by variant basenames for TiendaNube.
  if (jsData.variantImageBasenames.size > 0 && !isTiendaNube(url)) {
    const variantFiltered = candidates.filter(({ url }) => {
      try {
        const parts = new URL(url).pathname.split('/')
        const filename = (parts[parts.length - 1] || '').replace(/\.[^.]+$/, '').toLowerCase()
        const baseFilename = filename.replace(/[-_]\d+$/, '')
        return jsData.variantImageBasenames.has(filename) || 
               jsData.variantImageBasenames.has(baseFilename) ||
               Array.from(jsData.variantImageBasenames).some(vb => filename.startsWith(vb.replace(/[-_]\d+$/, '')))
      } catch {
        return false
      }
    })
    // Only use variant filtering if it keeps at least 50% of high-priority candidates
    const highPriorityCount = candidates.filter(c => c.score >= 5).length
    if (variantFiltered.length >= 1 && variantFiltered.length >= highPriorityCount * 0.5) {
      const remainingUrls = candidates.filter(({ url }) => !variantFiltered.some(vf => vf.url === url))
      for (const { url } of remainingUrls) {
        if (isLikelySizeGuideImage(url)) {
          sizeGuideImageUrls.push(url)
        }
      }
      return {
        images: [...new Set(variantFiltered.map(v => v.url))].slice(0, 10),
        sizeGuideImageUrls,
      }
    }
  }

  // Step 2: Filter by product URL path patterns
  const productPathCandidates = candidates.filter(({ url }) => isProductImageUrl(url))
  if (productPathCandidates.length >= 2) {
    // Further filter by slug match if possible
    if (slug) {
      const slugFiltered = productPathCandidates.filter(({ url }) =>
        url.toLowerCase().includes(slug.replace(/ /g, '-')) ||
        url.toLowerCase().includes(slug.replace(/ /g, '_'))
      )
      if (slugFiltered.length >= 1) {
        // Check remaining for size guide
        const remainingUrls = candidates.filter(({ url }) => !slugFiltered.some(sf => sf.url === url))
        for (const { url } of remainingUrls) {
          if (isLikelySizeGuideImage(url)) sizeGuideImageUrls.push(url)
        }
        return {
          images: [...new Set(slugFiltered.map(v => v.url))].slice(0, 10),
          sizeGuideImageUrls,
        }
      }
    }

    // Group by path pattern - if many come from the same CDN path structure, keep those
    // This helps distinguish product images from category/store images
    const pathGroups = new Map<string, typeof productPathCandidates>()
    for (const c of productPathCandidates) {
      try {
        const pathname = new URL(c.url).pathname
        // Get the directory path (without filename)
        const dirPath = pathname.substring(0, pathname.lastIndexOf('/'))
        if (!pathGroups.has(dirPath)) pathGroups.set(dirPath, [])
        pathGroups.get(dirPath)!.push(c)
      } catch {
        // ignore
      }
    }

    // The group with the most images is likely the product gallery
    const sortedGroups = [...pathGroups.entries()].sort((a, b) => b[1].length - a[1].length)
    if (sortedGroups.length > 0 && sortedGroups[0][1].length >= 2) {
      const bestGroup = sortedGroups[0][1]
      // Check remaining for size guide
      const bestUrls = new Set(bestGroup.map(v => v.url))
      for (const { url } of candidates) {
        if (!bestUrls.has(url) && isLikelySizeGuideImage(url)) {
          sizeGuideImageUrls.push(url)
        }
      }
      return {
        images: [...new Set(bestGroup.map(v => v.url))].slice(0, 10),
        sizeGuideImageUrls,
      }
    }

    // Check for size guide in remaining
    for (const { url } of candidates) {
      if (!productPathCandidates.some(pc => pc.url === url) && isLikelySizeGuideImage(url)) {
        sizeGuideImageUrls.push(url)
      }
    }

    return {
      images: [...new Set(productPathCandidates.map(v => v.url))].slice(0, 10),
      sizeGuideImageUrls,
    }
  }

  // Step 3: If we only have og:image + some other candidates, 
  // keep only high-scoring ones that are likely product images
  const highScoreCandidates = candidates.filter(({ score }) => score >= 5)
  if (highScoreCandidates.length >= 1) {
    // Check for size guide in remaining
    for (const { url } of candidates) {
      if (!highScoreCandidates.some(hs => hs.url === url) && isLikelySizeGuideImage(url)) {
        sizeGuideImageUrls.push(url)
      }
    }
    return {
      images: [...new Set(highScoreCandidates.map(v => v.url))].slice(0, 10),
      sizeGuideImageUrls,
    }
  }

  // Step 4: Last resort - LLM will filter later. Return all candidates ranked by score
  // but only include images that aren't obviously non-product
  const filteredCandidates = candidates.filter(({ url }) => !isExcludedImage(url))
  for (const { url } of candidates) {
    if (filteredCandidates.every(fc => fc.url !== url) && isLikelySizeGuideImage(url)) {
      sizeGuideImageUrls.push(url)
    }
  }

  return {
    images: [...new Set(filteredCandidates.map(v => v.url))].slice(0, 10),
    sizeGuideImageUrls,
  }
}

// ============ SIZE GUIDE IMAGE DETECTION ============

function isLikelySizeGuideImage(url: string): boolean {
  const lower = url.toLowerCase()
  return lower.includes('talle') || lower.includes('size') || lower.includes('medida') ||
    lower.includes('guia') || lower.includes('guide') || lower.includes('chart') ||
    lower.includes('talles') || lower.includes('medidas') || lower.includes('sizes')
}

// ============ SIZE GUIDE EXTRACTION ============

function extractSizeGuideFromHtml(html: string): string | null {
  // Look for size chart in HTML tables
  const tablePatterns = [
    // Generic size table
    /<table[^>]*(?:class=["'][^"']*size|id=["'][^"']*size|class=["'][^"']*talles|class=["'][^"']*medidas|class=["'][^"']*chart)[^>]*>[\s\S]*?<\/table>/i,
    // Any table with size-related headers
    /<table[^>]*>[\s\S]*?(?:<th[^>]*>[\s\S]*?(?:talle|size|medida|cm|inch))[\s\S]*?<\/table>/i,
    // Size chart divs
    /<div[^>]*(?:class=["'][^"']*(?:size-chart|size-guide|size-table|guia-talles|tabla-talles|tabla-medidas|medidas-producto)[^"']*)[^>]*>[\s\S]*?<\/div>/i,
    // Embedded size info in description
    /(?:gu[ií]a de talles|tabla de talles|tabla de medidas|size chart|size guide|medidas del producto)[\s\S]{0,3000}/i,
  ]

  for (const pattern of tablePatterns) {
    const match = html.match(pattern)
    if (match?.[0] && match[0].length > 50) {
      // Convert HTML table to readable text
      return htmlToReadableText(match[0])
    }
  }

  // Look for size chart as a section
  const sectionPatterns = [
    /<section[^>]*(?:class=["'][^"']*(?:size|talle|medida|chart)[^"']*)[^>]*>[\s\S]*?<\/section>/i,
    /<div[^>]*id=["'][^"']*(?:size|talle|medida|chart)[^"']*["'][^>]*>[\s\S]*?<\/div>/i,
  ]
  for (const pattern of sectionPatterns) {
    const match = html.match(pattern)
    if (match?.[0] && match[0].length > 50) {
      return htmlToReadableText(match[0])
    }
  }

  return null
}

function htmlToReadableText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/td>/gi, ' | ')
    .replace(/<\/th>/gi, ' | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .replace(/\|\s*\|/g, '|')
    .replace(/\n\s+/g, '\n')
    .trim()
    .substring(0, 5000)
}

// ============ HTML SECTION EXTRACTION FOR LLM ============

function extractRelevantHtml(html: string, url: string): string {
  const headMatch = html.match(/<head[\s\S]*?<\/head>/i)
  const head = headMatch?.[0]?.substring(0, 3000) || ''

  // Product section - try multiple selectors
  let productSection = ''
  const productPatterns = [
    /<div[^>]*(?:id=["'][^"']*product[^"']*["']|class=["'][^"']*(?:product-container|product-detail|product-info|js-product|product-description)[^"']*["'])[^>]*>[\s\S]{0,30000}<\/div>/i,
    /<div[^>]*class=["'][^"']*(?:description|product-about|product-content)[^"']*["'][^>]*>[\s\S]{0,20000}<\/div>/i,
    /<main[^>]*>[\s\S]{0,40000}<\/main>/i,
  ]
  for (const pattern of productPatterns) {
    const match = html.match(pattern)
    if (match) {
      productSection = match[0].substring(0, 15000)
      break
    }
  }

  // Size guide section
  const sizeGuide = extractSizeGuideFromHtml(html)?.substring(0, 3000) || ''

  // JSON-LD
  const jsonLdMatches = html.match(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)
  const jsonLd = jsonLdMatches?.map(m => m.substring(0, 2000)).join('\n') || ''

  // Script data (product info embedded in JS)
  let scriptData = ''
  const scriptPatterns = [
    /var\s+product\s*=\s*\{[\s\S]*?\};/i,
    /window\.product\s*=\s*\{[\s\S]*?\};/i,
    /window\.__INITIAL_STATE__\s*=\s*\{[\s\S]{0,5000}\};/i,
    /var\s+productData\s*=\s*\{[\s\S]*?\};/i,
  ]
  for (const pattern of scriptPatterns) {
    const match = html.match(pattern)
    if (match) {
      scriptData += match[0].substring(0, 3000) + '\n'
    }
  }

  return [head, productSection, sizeGuide, jsonLd, scriptData].filter(Boolean).join('\n---SECTION---\n').substring(0, 20000)
}

// ============ MAIN SCRAPE HANDLER ============

export async function POST(req: NextRequest) {
  try {
    const { url } = await req.json()
    if (!url || typeof url !== 'string') {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 })
    }

    const zai = await getZAI()

    // Step 1: Fetch the page HTML
    let html = ''
    let pageTitle = ''
    try {
      const pageResult = await zai.functions.invoke('page_reader', { url })
      html = pageResult.data?.html || ''
      pageTitle = pageResult.data?.title || ''
    } catch (err) {
      console.error('[SCRAPE] page_reader error:', err)
      return NextResponse.json({ error: 'Could not fetch page content. The URL may be inaccessible.' }, { status: 422 })
    }

    if (!html || html.length < 100) {
      return NextResponse.json({ error: 'Could not fetch page content' }, { status: 422 })
    }

    // Step 2: Extract JS-embedded data first (most reliable source)
    const jsData = extractFromJsData(html, url)
    console.log('[SCRAPE] JS data images:', jsData.images.length, jsData.images.slice(0, 3).map(u => u.substring(u.lastIndexOf('/') + 1)))

    // Step 3: Extract images with the improved strategy
    const { images: rawImages, sizeGuideImageUrls } = extractProductImages(html, url, jsData)
    console.log('[SCRAPE] Raw images:', rawImages.length)
    for (let i = 0; i < Math.min(rawImages.length, 5); i++) {
      const fn = rawImages[i].substring(rawImages[i].lastIndexOf('/') + 1)
      console.log(`  Image ${i+1}: ${fn}`)
    }
    console.log('[SCRAPE] Size guide image URLs:', sizeGuideImageUrls.length)

    // Step 4: Extract size guide from HTML
    const sizeGuideHtml = extractSizeGuideFromHtml(html)

    // Step 5: Extract metadata
    const metaDescription = extractDescriptionFromHtml(html)
    const store = extractStoreFromUrl(url)

    // Step 6: Extract relevant HTML for LLM processing
    const relevantHtml = extractRelevantHtml(html, url)

    // Step 7: Use LLM to extract structured data AND filter images
    const imageListForLLM = rawImages.length > 0
      ? rawImages.map((url, i) => `${i + 1}. ${url}`).join('\n')
      : 'No images found'

    const sizeGuideImageListForLLM = sizeGuideImageUrls.length > 0
      ? sizeGuideImageUrls.map((url, i) => `${i + 1}. ${url}`).join('\n')
      : 'No size guide images found'

    const prompt = `You are a product data extraction expert. Extract product information from this HTML of a product page.

URL: ${url}
Page title: ${pageTitle}
Store: ${store}
Meta description: ${metaDescription || 'N/A'}

HTML content:
${relevantHtml}

CANDIDATE IMAGES FOUND:
${imageListForLLM}

SIZE GUIDE CANDIDATE IMAGES:
${sizeGuideImageListForLLM}

IMPORTANT INSTRUCTIONS FOR IMAGES:
You must determine which of the CANDIDATE IMAGES above are ACTUAL PRODUCT PHOTOS (showing the product itself from different angles/colors) vs non-product images (logos, banners, related products, site assets).

Return the indices (1-based) of ONLY the images that are actual product photos. Consider:
- Product photos usually come from the same CDN path pattern
- Product photos usually show the item from front, back, side, detail views
- Exclude images that look like they belong to site navigation, other products, or marketing material
- If image URLs contain patterns like "related", "cross-sell", "recommend", "upsell" or are from different path structures, they are NOT product images
- Size guide images (charts/tables showing measurements) should be listed separately in sizeGuideImageIndices

SIZE GUIDE INSTRUCTIONS:
- The size guide may be embedded in the HTML as a table (already extracted above)
- It may also be one of the product images (a photo of a size chart)
- It may be linked from a sub-page URL like /size-guide, /guia-de-talles
- Look for any references to size charts, measurement tables, or guide links in the HTML
- If the product has a size guide link/tab/section, note its URL or content

Extract the following and return ONLY valid JSON (no markdown, no code fences):
{
  "title": "product title",
  "price": 12345.67 or null,
  "originalPrice": 15000.00 or null (if there's a sale/savings price),
  "currency": "ARS" or "USD" etc,
  "brand": "brand name or null",
  "description": "product description, cleaned and concise",
  "category": "one of: ropa, calzado, tecnologia, hogar, accesorios, deportes, otros",
  "color": "main color or null",
  "productImageIndices": [1, 2, 3] (1-based indices of ACTUAL PRODUCT PHOTOS from CANDIDATE IMAGES),
  "sizeGuideImageIndices": [4] (1-based indices of SIZE GUIDE images from CANDIDATE IMAGES, if any),
  "sizeGuideText": "the complete size guide text if found in HTML, including all measurements and sizes. Format as clean text with newlines. null if not found.",
  "sizeGuideUrl": "URL of size guide sub-page if found in links, or null"
}

Rules:
- price must be a number (no currency symbol, no dots as thousands separator)
- If price uses Argentine format like "$25.990" it means 25990. Convert correctly.
- category must be one of the exact values listed
- productImageIndices MUST only include images that show THE PRODUCT ITSELF
- For TiendaNube stores: product images all come from /stores/XXX/products/ path. The ACTUAL product images share a sequential naming pattern (like img_5657, img_5659, img_5660) while RELATED PRODUCT images have completely different name patterns (like img_4086, e28f5f61). Only include images with the SAME naming prefix as the first few images.
- Look at the first 2-3 images: they likely share a similar hash/prefix pattern. The remaining images with different patterns are from related products.
- If you see duplicate URLs (same image at different sizes), only count the unique ones once.
- Include ALL images that show the product from different angles. Do NOT exclude images just because they have a similar URL pattern. If images differ only by file extension or size suffix (e.g. img_5657-1024-1024.jpg vs img_5657-480-0.webp), treat them as the SAME image and include only ONE of them (prefer the highest resolution / -1024-1024 version).
- Return ONLY the JSON, nothing else.`

    let llmResponse = '{}'
    try {
      const completion = await Promise.race([
        zai.chat.completions.create({
          messages: [
            { role: 'system', content: 'You are a precise data extraction assistant. Return only valid JSON, no markdown or explanation.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.1,
        }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('LLM timeout')), 30000)),
      ])
      llmResponse = completion.choices?.[0]?.message?.content || '{}'
    } catch (err) {
      console.error('[SCRAPE] LLM error:', err)
      // Continue with fallback data
    }
    let extracted: Record<string, unknown>
    try {
      const jsonStr = llmResponse.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim()
      extracted = JSON.parse(jsonStr)
    } catch {
      extracted = { title: pageTitle }
    }

    // Step 7: Filter images based on LLM selection
    let finalImages = rawImages
    const productIndices = extracted.productImageIndices as number[] | undefined
    console.log('[SCRAPE] LLM productImageIndices:', productIndices, 'rawImages:', rawImages.length)
    if (productIndices && productIndices.length > 0 && rawImages.length > 0) {
      // Deduplicate LLM indices before mapping (LLM may return duplicate indices)
      const uniqueIndices = [...new Set(productIndices)]
      const selected = uniqueIndices
        .filter(i => i >= 1 && i <= rawImages.length)
        .map(i => rawImages[i - 1])
      if (selected.length > 0) {
        finalImages = selected
      }
    }

    // Deduplicate final images: first by exact URL, then by base key
    // Exact URL dedup (same image at different resolutions becomes same URL after upgrade)
    const seenUrls = new Set<string>()
    const exactDeduped = finalImages.filter(url => {
      const normalized = url.trim().toLowerCase()
      if (seenUrls.has(normalized)) return false
      seenUrls.add(normalized)
      return true
    })
    // Base-key dedup (same image at different sizes/formats that produce different URLs)
    finalImages = deduplicateByBaseKey(exactDeduped)
    console.log('[SCRAPE] Final dedup: exact =', exactDeduped.length, 'base-key =', finalImages.length)

    // Also check if LLM identified size guide images
    const sizeGuideIndices = extracted.sizeGuideImageIndices as number[] | undefined
    if (sizeGuideIndices && sizeGuideIndices.length > 0) {
      for (const idx of sizeGuideIndices) {
        if (idx >= 1 && idx <= rawImages.length) {
          sizeGuideImageUrls.push(rawImages[idx - 1])
        }
      }
    }

    // Step 8: If there's a size guide sub-page URL, fetch it
    let extraSizeGuide = ''
    const sizeGuideUrl = extracted.sizeGuideUrl as string | undefined
    if (sizeGuideUrl) {
      try {
        const sgResult = await zai.functions.invoke('page_reader', { url: sizeGuideUrl })
        const sgHtml: string = sgResult.data?.html || ''
        if (sgHtml) {
          extraSizeGuide = extractSizeGuideFromHtml(sgHtml) || ''
        }
      } catch {
        // Size guide page not accessible, that's ok
      }
    }

    // Step 9: Compile the size guide
    const sizeGuideParts = [
      (extracted.sizeGuideText as string) || '',
      sizeGuideHtml || '',
      extraSizeGuide,
      jsData.sizeGuideText || '',
    ].filter(Boolean)

    const compiledSizeGuide = sizeGuideParts.length > 0
      ? sizeGuideParts.join('\n\n').substring(0, 5000)
      : null

    const result: ScrapeResult = {
      title: (extracted.title as string) || pageTitle,
      price: (extracted.price as number) ?? null,
      originalPrice: (extracted.originalPrice as number) ?? null,
      currency: (extracted.currency as string) || 'ARS',
      brand: (extracted.brand as string) || null,
      store,
      description: (extracted.description as string) || metaDescription,
      images: finalImages,
      sizeGuide: compiledSizeGuide,
      sizeGuideImageUrls: [...new Set(sizeGuideImageUrls)],
      category: (extracted.category as string) || 'otros',
      color: (extracted.color as string) || null,
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error('POST /api/scrape error:', error)
    const msg = error instanceof Error ? error.message : 'Failed to scrape URL'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
