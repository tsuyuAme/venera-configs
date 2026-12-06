/**
 * WeLoMa (weloma.net) - Venera / Venera-Next ComicSource
 * Supports search, explore, read, login, and site bookmarks.
 */
class Weloma extends ComicSource {
  name = "WeLoMa"
  key = "weloma"
  version = "1.1.4"
  minAppVersion = "1.0.0"
  url = "https://weloma.net"

  static baseUrl = "https://weloma.net"
  // Fixed bookmarks list path on this site (shows current user's bookmarks when logged in)
  static bookmarksPath = "/l/0I9xj"
  // Fixed search results path (homepage search form posts here: /l/0OYCn?name=<keyword>)
  static searchPath = "/l/0OYCn"

  get base() {
    return Weloma.baseUrl
  }

  get headers() {
    return {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      "Referer": this.base + "/",
    }
  }

  get ajaxHeaders() {
    return {
      ...this.headers,
      "X-Requested-With": "XMLHttpRequest",
      "Accept": "application/json, text/javascript, */*; q=0.01",
    }
  }

  // --- helpers ---

  b64decode(str) {
    if (typeof Convert !== "undefined" && Convert.decodeBase64) {
      let bytes = Convert.decodeBase64(str)
      return Convert.decodeUtf8(bytes)
    }
    if (typeof atob === "function") {
      return atob(str)
    }
    throw "base64 decode not available"
  }

  decodeDataEnc(html) {
    let m = html.match(/data-enc=["']([^"']+)["']/)
    if (!m) return ""
    try {
      return this.b64decode(m[1]).trim()
    } catch (e) {
      return ""
    }
  }

  /**
   * The site only shows relative chapter times ("6 hours ago", "3 weeks ago").
   * Venera's follow-updates (追更) compares a YYYY-M-D updateTime string from
   * loadInfo to detect new chapters, so convert the relative time here.
   *
   * Only "hours/days ago" buckets are converted: the site increments those in
   * exact 24h steps, so the derived date is exact and stable. Coarser buckets
   * ("weeks/months ago") would drift day by day and cause false "updated"
   * flags on every check, so they return "" (no updateTime). This still
   * detects every new chapter: a fresh chapter always starts in the
   * hours/days buckets. For fully exact tracking use the app's per-source
   * "chapter" follow-updates mode (chapter ids are compared instead).
   */
  relativeToUpdateTime(text) {
    let t = String(text || "").trim().toLowerCase()
    let d = new Date()
    let m = t.match(
      /(\d+)\s*(second|sec|minute|min|hour|hr|day)s?\s+ago/i
    )
    if (m) {
      let n = parseInt(m[1])
      let unit = m[2]
      if (unit.startsWith("sec")) d.setSeconds(d.getSeconds() - n)
      else if (unit.startsWith("min")) d.setMinutes(d.getMinutes() - n)
      else if (unit.startsWith("hour") || unit === "hr")
        d.setHours(d.getHours() - n)
      else if (unit.startsWith("day")) d.setDate(d.getDate() - n)
    } else if (!/ago/i.test(t)) {
      // "just now" or unrecognized format → treat as posted today
    } else {
      // "weeks/months/years ago" → too coarse, no stable date available
      return ""
    }
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate()
  }


  normalizeCover(url) {
    if (!url) return ""
    url = String(url).trim()
    if (url.startsWith("//")) url = "https:" + url
    url = url.replace(/\?imgmax=\d+/i, "")
    // remove size limit query params commonly used on thumbs
    url = url.replace(/([?&])w=\d+/i, "$1").replace(/[?&]$/, "")
    return url
  }

  absUrl(path) {
    if (!path) return ""
    if (path.startsWith("http")) return path
    if (path.startsWith("//")) return "https:" + path
    if (!path.startsWith("/")) path = "/" + path
    return this.base + path
  }

  mangaIdFromUrl(url) {
    let m = String(url).match(/\/m\/([^\/\?#]+)/)
    return m ? m[1] : String(url).replace(/^\/m\//, "")
  }

  chapterIdFromUrl(url) {
    let m = String(url).match(/\/c\/([^\/\?#]+)/)
    return m ? m[1] : String(url).replace(/^\/c\//, "")
  }

  /** Extract CSRF-like token from any page HTML */
  extractToken(html) {
    let m =
      html.match(/name=["']token["']\s+value=["']([a-f0-9]+)["']/) ||
      html.match(/cont\.userForm\.php\?action=login&token=([a-f0-9]+)/) ||
      html.match(/token=([a-f0-9]{20,})/)
    return m ? m[1] : ""
  }

  isLoggedInHtml(html) {
    // logged-in pages contain User CP / logout; guest shows Login modal triggers
    if (/action=logout/i.test(html)) return true
    if (/User CP/i.test(html) && /Bookmarks/i.test(html)) return true
    return false
  }

  parseListComics(html) {
    let comics = []
    let parts = html.split(/class="thumb-item-flow/)
    for (let i = 1; i < parts.length; i++) {
      let block = parts[i]
      let idMatch = block.match(/href="(\/m\/[^"]+)"/)
      if (!idMatch) continue
      let id = this.mangaIdFromUrl(idMatch[1])

      let title = ""
      let seriesMatch = block.match(/series-title[^>]*>([\s\S]*?)<\//)
      if (seriesMatch) {
        title = seriesMatch[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()
      }
      if (!title) {
        let tMatch = block.match(/title="([^"]{5,})"/)
        if (tMatch && !/^Chap/i.test(tMatch[1])) title = tMatch[1]
      }
      if (!title) title = id

      let cover = ""
      let bg = block.match(/background-image:\s*url\(['"]?([^'")\s]+)['"]?\)/i)
      if (bg) cover = this.normalizeCover(bg[1])
      if (!cover) {
        let img = block.match(/(?:data-src|src)="(https?:\/\/[^"]+)"/i)
        if (img) cover = this.normalizeCover(img[1])
      }

      let subtitle = ""
      let ch =
        block.match(/Last chapter:\s*([^<]+)/i) ||
        block.match(/title="(Chap[^"]*)"/i)
      if (ch) subtitle = ch[1].replace(/\s+/g, " ").trim()

      // numeric mid for bookmark API (data-id on thumb)
      let midMatch = block.match(/data-id="(\d+)"/) || block.match(/id="bm_(\d+)"/)
      if (midMatch) {
        try {
          this.saveData("mid_" + id, midMatch[1])
        } catch (e) {}
      }

      comics.push({
        id: id,
        title: title,
        cover: cover,
        subtitle: subtitle,
        description: subtitle,
      })
    }
    let seen = {}
    let out = []
    for (let c of comics) {
      if (seen[c.id]) continue
      seen[c.id] = true
      out.push(c)
    }
    return out
  }

  async fetchToken() {
    let res = await Network.get(this.base + "/", this.headers)
    if (res.status !== 200) throw `Invalid status: ${res.status}`
    let token = this.extractToken(res.body)
    if (!token) throw "Cannot get login token"
    return token
  }

  async resolveMid(comicId) {
    let cached = null
    try {
      cached = this.loadData("mid_" + comicId)
    } catch (e) {}
    if (cached) return String(cached)

    let res = await Network.get(`${this.base}/m/${comicId}`, this.headers)
    if (res.status !== 200) throw `Invalid status: ${res.status}`
    let mid =
      (res.body.match(/name=["']mid["']\s+value=["'](\d+)["']/) || [])[1] ||
      (res.body.match(/data-id=["'](\d+)["']/) || [])[1] ||
      (res.body.match(/delete_bookmark\((\d+)\)/) || [])[1]
    if (!mid) throw "Cannot resolve manga numeric id (mid)"
    try {
      this.saveData("mid_" + comicId, mid)
    } catch (e) {}
    return mid
  }

  init() {}

  // --- account ---

  account = {
    login: async (account, pwd) => {
      let token = await this.fetchToken()
      let res = await Network.post(
        `${this.base}/controllers/cont.userForm.php?action=login&token=${token}`,
        {
          ...this.ajaxHeaders,
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          Origin: this.base,
          Referer: this.base + "/",
        },
        `email=${encodeURIComponent(account)}&password=${encodeURIComponent(pwd)}&isRemember=1`
      )
      if (res.status !== 200) {
        throw `Login failed: HTTP ${res.status}`
      }
      // success typically returns "..." ; failure may contain error text
      let body = (res.body || "").trim()
      if (/invalid|incorrect|error|wrong|fail/i.test(body) && body.length > 5) {
        throw `Login failed: ${body.replace(/<[^>]+>/g, " ").slice(0, 120)}`
      }
      // verify session by loading homepage
      let home = await Network.get(this.base + "/", this.headers)
      if (!this.isLoggedInHtml(home.body || "")) {
        // cookie userId is another signal if Network exposes cookies
        throw "Login failed: session not established"
      }
      try {
        this.saveData("logged_in", "1")
        this.saveData("account", account)
      } catch (e) {}
      return "ok"
    },

    logout: async () => {
      try {
        let token = await this.fetchToken()
        await Network.get(
          `${this.base}/controllers/cont.userForm.php?action=logout&token=${token}`,
          this.headers
        )
      } catch (e) {}
      try {
        this.saveData("logged_in", "")
        this.saveData("account", "")
        Network.deleteCookies(this.base)
      } catch (e) {}
      return "ok"
    },

    registerWebsite: "https://weloma.net/",
  }

  // --- favorites (site bookmarks) ---

  favorites = {
    multiFolder: false,

    addOrDelFavorite: async (comicId, folderId, isAdding) => {
      let mid = await this.resolveMid(comicId)
      // load detail to get fresh token + current bookmark state
      let pageRes = await Network.get(`${this.base}/m/${comicId}`, this.headers)
      if (pageRes.status !== 200) throw `Invalid status: ${pageRes.status}`
      let html = pageRes.body
      if (!this.isLoggedInHtml(html)) {
        throw "Not logged in"
      }
      let token = this.extractToken(html)
      if (!token) throw "Cannot get token"

      let btn = html.match(/id=["']bookmark_btn["'][^>]*action=["']([^"']+)["']/i)
      let action = btn ? btn[1] : ""
      // action "bookmark" means currently NOT bookmarked; "unbookmark" means already bookmarked
      let currentlyFav = action === "unbookmark"

      if (isAdding && currentlyFav) return "ok"
      if (!isAdding && !currentlyFav) return "ok"

      let res = await Network.post(
        `${this.base}/app/manga/controllers/cont.bookmark.php`,
        {
          ...this.ajaxHeaders,
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          Origin: this.base,
          Referer: `${this.base}/m/${comicId}`,
        },
        `token=${encodeURIComponent(token)}&mid=${encodeURIComponent(mid)}`
      )
      if (res.status !== 200) {
        throw `Favorite request failed: HTTP ${res.status}`
      }
      return "ok"
    },

    loadComics: async (page, folder) => {
      page = page || 1
      // bookmarks page lists all user bookmarks (pagination if present)
      let url = this.base + Weloma.bookmarksPath
      if (page > 1) {
        url += (url.indexOf("?") >= 0 ? "&" : "?") + "page=" + page
      }
      let res = await Network.get(url, this.headers)
      if (res.status !== 200) throw `Invalid status: ${res.status}`
      if (!this.isLoggedInHtml(res.body)) {
        throw "Not logged in"
      }
      let comics = this.parseListComics(res.body)
      return {
        comics: comics,
        maxPage: comics.length > 0 ? page : 1,
      }
    },
  }

  // --- explore ---

  explore = [
    {
      title: "Latest Updates",
      type: "multiPageComicList",
      load: async (page) => {
        page = page || 1
        let url = `${this.base}/manga-list.html?listType=pagination&page=${page}&sort=last_update&sort_type=DESC`
        let res = await Network.get(url, this.headers)
        if (res.status !== 200) throw `Invalid status: ${res.status}`
        let comics = this.parseListComics(res.body)
        return {
          comics: comics,
          maxPage: page + (comics.length > 0 ? 1 : 0),
        }
      },
    },
  ]

  // --- search ---

  search = {
    load: async (keyword, options, page) => {
      page = page || 1
      // The old POST /app/manga/controllers/search.single.php endpoint ignores
      // the "term" param and always returns the same list. The real search is
      // the homepage form: GET /l/0OYCn?name=<keyword>&page=<n>
      let url =
        this.base + Weloma.searchPath +
        "?name=" + encodeURIComponent(keyword) +
        "&page=" + page
      let res = await Network.get(url, this.headers)
      if (res.status !== 200) throw `Invalid status: ${res.status}`

      let comics = this.parseListComics(res.body)

      // The pagination bar shows "Page X of Y"; out-of-range pages are
      // clamped back to page 1 by the site, so parse it to avoid an
      // infinite "next page" loop.
      let maxPage = page
      let pm = res.body.match(/Page\s+\d+\s+of\s+(\d+)/i)
      if (pm) {
        maxPage = parseInt(pm[1]) || page
      } else if (comics.length > 0) {
        maxPage = page + 1
      }

      return {
        comics: comics,
        maxPage: maxPage,
      }
    },
  }

  // --- comic ---

  comic = {
    loadInfo: async (id) => {
      let res = await Network.get(`${this.base}/m/${id}`, this.headers)
      if (res.status !== 200) throw `Invalid status: ${res.status}`
      let html = res.body

      let title = this.decodeDataEnc(html)
      if (title) {
        title = title
          .replace(/^Read Manga\s+/i, "")
          .replace(/\s+chapter\s+.*/i, "")
          .replace(/\s+-\s*Weloma.*$/i, "")
          .trim()
      }
      if (!title) {
        let h3 = html.match(/<h3[^>]*data-enc=["']([^"']+)["']/)
        if (h3) {
          try {
            title = this.b64decode(h3[1]).trim()
          } catch (e) {}
        }
      }
      if (!title) {
        let t = html.match(/<title>([^<]+)/i)
        if (t) title = t[1].replace(/\s*-\s*Weloma.*$/i, "").trim()
      }
      if (!title) title = id

      let cover = ""
      let coverMatch =
        html.match(/itemprop="image"\s+src="(https?:\/\/[^"]+)"/i) ||
        html.match(/property="og:image"\s+content="(https?:\/\/[^"]+)"/i) ||
        html.match(/background-image:\s*url\(['"]?(https?:\/\/[^'")\s]+)/i)
      if (coverMatch) {
        cover = this.normalizeCover(coverMatch[1])
      }
      // extra fallback: first large image on page
      if (!cover) {
        let imgs = html.match(/https?:\/\/s\d*\.ihlv[^"'\s>]+/gi) || []
        for (let u of imgs) {
          if (/avatar|icon|gif/i.test(u)) continue
          cover = this.normalizeCover(u)
          break
        }
      }

            // Only parse metadata inside .manga-info to avoid grabbing page scripts as tags
      let infoBlock = ""
      let infoMatch = html.match(/class="manga-info"[\s\S]*?<\/ul>/i)
      if (infoMatch) infoBlock = infoMatch[0]
      else infoBlock = html

      let description = ""
      let other = infoBlock.match(/Other names<\/b>\s*:\s*([\s\S]*?)<\/li>/i)
      if (other) {
        description = other[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()
      }
      let summary = html.match(/class="summary-content"[^>]*>([\s\S]*?)<\/div>/i)
      if (summary) {
        let s = summary[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
        if (s) description = description ? description + "\n" + s : s
      }

      let authors = []
      let authorMatch = infoBlock.match(/Author\(?s\)?<\/b>\s*:\s*([\s\S]*?)<\/li>/i)
      if (authorMatch) {
        let links = authorMatch[1].match(/<a[^>]*>([^<]+)<\/a>/gi) || []
        for (let a of links) {
          let t = a.replace(/<[^>]+>/g, "").trim()
          if (t) authors.push(t)
        }
        if (authors.length === 0) {
          let plain = authorMatch[1].replace(/<[^>]+>/g, ",").split(",")
          for (let x of plain) {
            x = x.trim()
            if (x && x.length < 80) authors.push(x)
          }
        }
      }

      let tags = []
      let genreMatch = infoBlock.match(/Genre\(?s\)?<\/b>\s*:\s*([\s\S]*?)<\/li>/i)
      if (genreMatch) {
        let links = genreMatch[1].match(/<a[^>]*>([^<]+)<\/a>/gi) || []
        for (let a of links) {
          let t = a.replace(/<[^>]+>/g, "").trim()
          if (t && t.length < 40) tags.push(t)
        }
      }

      let status = ""
      let statusMatch = infoBlock.match(/Status<\/b>\s*:\s*([\s\S]*?)<\/li>/i)
      if (statusMatch) {
        status = statusMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
      }

      let magazine = ""
      let magMatch = infoBlock.match(/Magazine<\/b>\s*:\s*([\s\S]*?)<\/li>/i)
      if (magMatch) {
        let links = magMatch[1].match(/<a[^>]*>([^<]+)<\/a>/gi) || []
        magazine = links.map(a => a.replace(/<[^>]+>/g, "").trim()).filter(Boolean).join(", ")
      }

// mid for favorites
      let mid =
        (html.match(/name=["']mid["']\s+value=["'](\d+)["']/) || [])[1] ||
        (html.match(/data-id=["'](\d+)["']/) || [])[1]
      if (mid) {
        try {
          this.saveData("mid_" + id, mid)
        } catch (e) {}
      }

      // favorite state from bookmark button
      let isFavorite = false
      let btn = html.match(/id=["']bookmark_btn["'][^>]*action=["']([^"']+)["']/i)
      if (btn && btn[1] === "unbookmark") {
        isFavorite = true
      }

      // chapters (site lists newest first → reverse to Chapter 1 first for 升序)
      let chapters = {}
      let listIdx = html.search(/list-chapters/i)
      let block = listIdx >= 0 ? html.substring(listIdx) : html
      let cut = block.search(/comments-container/i)
      if (cut > 0) block = block.substring(0, cut)

      // Follow-updates support: expose the newest chapter's date as updateTime.
      // The first chapter-time in the list belongs to the newest chapter.
      let updateTime = ""
      let newestTime = block.match(/class="chapter-time"[^>]*>([\s\S]*?)<\//i)
      if (newestTime) {
        updateTime = this.relativeToUpdateTime(newestTime[1])
      }

      let ordered = []
      // match <a href="/c/..." title="Chapter N">
      let re = /<a[^>]*href="(\/c\/[^"]+)"[^>]*>/gi
      let m
      while ((m = re.exec(block)) !== null) {
        let tag = m[0]
        let cid = this.chapterIdFromUrl(m[1])
        let name = ""
        let tm = tag.match(/title="([^"]*)"/i)
        if (tm) name = tm[1].trim()
        if (!name) {
          // fallback: text inside this <a>...</a>
          let end = block.indexOf("</a>", m.index)
          if (end > m.index) {
            let inner = block.substring(m.index, end)
            let nm = inner.match(/chapter-name[^>]*>([\s\S]*?)<\//i)
            if (nm) name = nm[1].replace(/<[^>]+>/g, "").trim()
            if (!name) {
              name = inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
              name = name.replace(/\d+\s+(years|months|days|hours|minutes|seconds)\s+ago/gi, "").trim()
            }
          }
        }
        if (!name) name = cid
        if (ordered.every(x => x.id !== cid)) {
          ordered.push({ id: cid, name: name })
        }
      }
      // oldest first so app 升序 ≈ 1→N, 降序 ≈ N→1
      ordered.reverse()
      let flat = {}
      for (let ch of ordered) {
        flat[ch.id] = ch.name
      }
      if (Object.keys(flat).length === 0) {
        let all = html.matchAll(/href="(\/c\/[^"]+)"/g)
        for (let x of all) {
          let cid = this.chapterIdFromUrl(x[1])
          if (!flat[cid]) flat[cid] = cid
        }
      }
      // Use a single group so the app marks read chapters via string keys
      // (flat chapter path compares Set<String> with int and never matches;
      //  CopyManga works because it returns grouped chapters.)
      chapters = { "Chapters": flat }

      let tagsMap = {}
      if (authors.length) tagsMap["Author"] = authors
      if (tags.length) tagsMap["Genre"] = tags
      if (status) tagsMap["Status"] = [status]
      if (magazine) tagsMap["Magazine"] = [magazine]

      return {
        title: title,
        cover: cover,
        description: description,
        tags: tagsMap,
        chapters: chapters,
        updateTime: updateTime || undefined,
        isFavorite: isFavorite,
      }
    },

    loadEp: async (comicId, epId) => {
      if (!epId || epId === "null" || epId === "undefined") {
        throw "Invalid chapter id"
      }
      let res = await Network.get(`${this.base}/c/${epId}`, {
        ...this.headers,
        Referer: `${this.base}/m/${comicId}`,
      })
      if (res.status !== 200) throw `Invalid status: ${res.status}`
      let html = res.body

      let images = []
      let re = /data-img=['"]([^'"]+)['"]/g
      let m
      while ((m = re.exec(html)) !== null) {
        try {
          let url = this.b64decode(m[1]).trim()
          if (url.startsWith("http")) images.push(url)
        } catch (e) {}
      }
      if (images.length === 0) {
        let re2 =
          /class=['"][^'"]*chapter-img[^'"]*['"][^>]+src=['"](https?:\/\/[^'"]+)['"]/gi
        while ((m = re2.exec(html)) !== null) {
          images.push(m[1])
        }
      }
      if (images.length === 0) {
        throw "No images found (site layout may have changed)"
      }
      return { images: images }
    },

    onImageLoad: (url, comicId, epId) => {
      return {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Referer: `${this.base}/`,
          Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        },
      }
    },

    // History / list covers use this (not onImageLoad)
    onThumbnailLoad: (url) => {
      return {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Referer: "https://weloma.net/",
          Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        },
      }
    },
  }
}
