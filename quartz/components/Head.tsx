import { i18n } from "../i18n"
import { getFileExtension, joinSegments, simplifySlug } from "../util/path"
import { CSSResourceToStyleElement, JSResourceToScriptElement } from "../util/resources"
import { googleFontHref, googleFontSubsetHref } from "../util/theme"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { unescapeHTML } from "../util/escape"
import { CustomOgImagesEmitterName } from "../plugins/emitters/ogImage"
import { buildPageJsonLd, isNoIndexPage } from "../util/seo"

function buildCompactTitle(slug: string | undefined, rawFrontmatterTitle: unknown, suffix: string, fallback: string): string {
  if (slug === "index") {
    return "Wiki Catania Calcio — Enciclopedia & Archivio Storico (1929–Oggi)"
  }
  let rawTitle = String(rawFrontmatterTitle ?? fallback).replace(/\s+/g, " ").trim()
  rawTitle = rawTitle.replace(
    / — Scheda Giocatore e Statistiche nel Calcio Catania$/i,
    " — Statistiche Calcio Catania",
  )
  if (rawTitle.length + suffix.length <= 65) {
    return rawTitle + suffix
  }
  if (rawTitle.length <= 65) {
    return rawTitle
  }
  const cut = rawTitle.slice(0, 64)
  const lastSpace = cut.lastIndexOf(" ")
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut).replace(/[\s—–-]+$/, "") + "…"
}

function buildCompactDescription(rawDesc: string): string {
  const clean = rawDesc.replace(/\s+/g, " ").trim()
  if (clean.length <= 160) return clean
  const cut = clean.slice(0, 157)
  const lastSpace = cut.lastIndexOf(" ")
  return (lastSpace > 100 ? cut.slice(0, lastSpace) : cut).trimEnd() + "…"
}

export default (() => {
  const Head: QuartzComponent = ({
    cfg,
    fileData,
    externalResources,
    ctx,
  }: QuartzComponentProps) => {
    const titleSuffix = cfg.pageTitleSuffix ?? ""
    const title = buildCompactTitle(
      fileData.slug,
      fileData.frontmatter?.title,
      titleSuffix,
      i18n(cfg.locale).propertyDefaults.title,
    )
    const rawDescription =
      fileData.frontmatter?.socialDescription ??
      fileData.frontmatter?.description ??
      unescapeHTML(fileData.description?.trim() ?? i18n(cfg.locale).propertyDefaults.description)
    const description = buildCompactDescription(String(rawDescription))

    const { css, js, additionalHead } = externalResources

    const url = new URL(`https://${cfg.baseUrl ?? "example.com"}`)

    // Url canonico della pagina corrente allineato a simplifySlug / sitemap.xml (senza /index finale)
    const canonicalSlug = fileData.slug === "404" ? "" : simplifySlug(fileData.slug!)
    const socialUrl =
      fileData.slug === "404"
        ? url.toString()
        : joinSegments(url.toString(), encodeURI(canonicalSlug))

    const usesCustomOgImage = ctx.cfg.plugins.emitters.some(
      (e) => e.name === CustomOgImagesEmitterName,
    )
    const ogImageDefaultPath = `https://${cfg.baseUrl}/static/og-image.png`

    const rawPageImage =
      (fileData.frontmatter?.socialImage as string | undefined) ??
      (fileData.frontmatter?.cover_image as string | undefined) ??
      (fileData.frontmatter?.image as string | undefined)

    let pageOgImage = ogImageDefaultPath
    if (rawPageImage && typeof rawPageImage === "string" && rawPageImage.trim().length > 0) {
      const cleanImg = rawPageImage.trim()
      if (cleanImg.startsWith("http://") || cleanImg.startsWith("https://")) {
        pageOgImage = cleanImg
      } else {
        const pathPart = cleanImg.startsWith("/") ? cleanImg.slice(1) : cleanImg
        pageOgImage = `https://${cfg.baseUrl}/${pathPart}`
      }
    }
    const ogExtRaw = getFileExtension(pageOgImage) ?? "png"
    const cleanExt = ogExtRaw.replace(/^\./, "").toLowerCase()
    const ogMimeType = `image/${cleanExt === "jpg" ? "jpeg" : cleanExt || "png"}`

    const fmObj = fileData.frontmatter as Record<string, any> | undefined
    const noIndex = isNoIndexPage(fileData.slug, fmObj)
    const modifiedIso =
      fileData.dates?.modified?.toISOString() ??
      (typeof fmObj?.last_verified_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fmObj.last_verified_date)
        ? fmObj.last_verified_date
        : undefined)
    const jsonLd =
      !noIndex && cfg.baseUrl
        ? buildPageJsonLd({
            slug: (fileData.slug ?? "index") as string,
            baseUrl: cfg.baseUrl,
            title,
            description,
            socialUrl,
            imageUrl: pageOgImage,
            fm: fmObj,
            modifiedIso,
          })
        : null

    return (
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{title}</title>
        <meta
          name="robots"
          content={noIndex ? "noindex, follow" : "index, follow, max-image-preview:large, max-snippet:-1"}
        />
        <meta name="referrer" content="strict-origin-when-cross-origin" />
        <meta
          http-equiv="Content-Security-Policy"
          content="default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cloud.umami.is; connect-src 'self' https://cloud.umami.is https://gateway.umami.is https://script.google.com https://script.googleusercontent.com; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self' https://script.google.com;"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var isGh = window.location.hostname.endsWith(".github.io");
                var path = window.location.pathname.replace(new RegExp("/+", "g"), "/");
                if (isGh && !path.startsWith("/wikicataniacalcio")) {
                  window.location.replace("/wikicataniacalcio" + path + window.location.search + window.location.hash);
                  return;
                }
                var clean = isGh ? path.slice("/wikicataniacalcio".length) : path;
                var rootSections = [
                  "01-societa", "02-cronistoria", "03-tesserati", "04-strutture",
                  "05-identita-e-simboli", "06-tifoseria-e-cultura", "07-media-e-comunicazione",
                  "08-settori-paralleli", "tags", "note-legali-privacy-accessibilita",
                  "segnala-correzione"
                ];
                var segs = clean.split("/").filter(Boolean);
                var lastIdx = -1;
                for (var i = 0; i < segs.length; i++) {
                  if (rootSections.indexOf(segs[i]) !== -1) lastIdx = i;
                }
                if (lastIdx > 0) {
                  var unnested = (isGh ? "/wikicataniacalcio" : "") + "/" + segs.slice(lastIdx).join("/") + (window.location.pathname.endsWith("/") ? "/" : "");
                  window.location.replace(unnested + window.location.search + window.location.hash);
                }
              })();
            `,
          }}
        />
        {cfg.theme.cdnCaching && cfg.theme.fontOrigin === "googleFonts" && (
          <>
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link rel="preconnect" href="https://fonts.gstatic.com" />
            <link rel="stylesheet" href={googleFontHref(cfg.theme)} />
            {cfg.theme.typography.title && (
              <link rel="stylesheet" href={googleFontSubsetHref(cfg.theme, cfg.pageTitle)} />
            )}
          </>
        )}

        <meta name="og:site_name" content={cfg.pageTitle}></meta>
        <meta property="og:title" content={title} />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta property="og:description" content={description} />
        <meta property="og:image:alt" content={description} />

        {!usesCustomOgImage && (
          <>
            <meta property="og:image" content={pageOgImage} />
            <meta property="og:image:url" content={pageOgImage} />
            <meta name="twitter:image" content={pageOgImage} />
            <meta property="og:image:type" content={ogMimeType} />
          </>
        )}

        {cfg.baseUrl && (
          <>
            <meta property="twitter:domain" content={cfg.baseUrl}></meta>
            <meta property="og:url" content={socialUrl}></meta>
            <meta property="twitter:url" content={socialUrl}></meta>
            <link rel="canonical" href={socialUrl} />
          </>
        )}

        {/* Favicon & Web App Icons - Conforme a Google Search Central & Standard W3C/Apple */}
        <link rel="icon" href="/favicon.ico" sizes="48x48 32x32 16x16" />
        <link rel="icon" type="image/svg+xml" href="/static/favicon.svg" />
        <link rel="icon" type="image/png" sizes="48x48" href="/static/icon-48.png" />
        <link rel="icon" type="image/png" sizes="192x192" href="/static/icon-192.png" />
        <link rel="icon" type="image/png" sizes="512x512" href="/static/icon.png" />
        <link rel="shortcut icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" sizes="180x180" href="/static/icon.png" />
        <meta name="description" content={description} />
        <meta name="generator" content="Quartz" />
        {jsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
            }}
          />
        )}

        {cfg.analytics?.provider === "umami" && (
          <script
            defer
            src={`${(cfg.analytics.host ?? "https://cloud.umami.is").replace(/\/+$/, "")}/script.js`}
            data-website-id={cfg.analytics.websiteId}
            data-domains="wikicataniacalcio.com,www.wikicataniacalcio.com"
          ></script>
        )}

        {css.map((resource) => CSSResourceToStyleElement(resource, true))}
        {js
          .filter((resource) => resource.loadTime === "beforeDOMReady")
          .map((res) => JSResourceToScriptElement(res, true))}
        {additionalHead.map((resource) => {
          if (typeof resource === "function") {
            return resource(fileData)
          } else {
            return resource
          }
        })}
      </head>
    )
  }

  return Head
}) satisfies QuartzComponentConstructor
