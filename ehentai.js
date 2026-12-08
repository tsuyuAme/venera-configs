class Ehentai extends ComicSource {
    // Note: The fields which are marked as [Optional] should be removed if not used

    // name of the source
    name = "ehentai"

    // unique id of the source
    key = "ehentai"

    version = "1.2.3"

    minAppVersion = "1.5.3"

    // update url
    url = "https://raw.githubusercontent.com/tsuyuAme/venera-configs/main/ehentai.js"

    /**
     * cached api key
     * @type {string | null}
     */
    apiKey = null

    /**
     * cached uid key
     * @type {string | null}
     */
    uid = null

    /**
     * @param url
     * @returns {{id: string, token: string}}
     */
    parseUrl(url) {
        let segments = url.split("/")
        let id = segments[4]
        let token = segments[5]
        return {
            id: id,
            token: token
        }
    }

    async checkEHEvent() {
        if (!this.isLogged) {
            return;
        }
        if (!this.loadSetting("ehevent")) {
            return;
        }
        const lastEvent = this.loadData("lastEventTime");
        const newTime = new Date().toISOString().split("T")[0];
        if (lastEvent == newTime) {
            return;
        }
        // `getGalleries` runs once per page, so this used to fire an extra
        // news.php request for every page load — a 20-artist scan meant 20
        // additional requests to a site that already throttles hard. Once per
        // run is enough for an announcement banner.
        if (this._ehEventChecked) {
            return;
        }
        this._ehEventChecked = true;
        const res = await Network.get("https://e-hentai.org/news.php", {});
        if (res.status !== 200) {
            return;
        }
        this.saveData("lastEventTime", newTime);
        const document = new HtmlDocument(res.body);
        const eventPane = document.getElementById("eventpane");
        if (eventPane == null) {
            return;
        }
        const dawnInfo = eventPane.querySelector("div > p:nth-child(2)");
        if (dawnInfo == null) {
            return;
        }
        UI.showMessage(dawnInfo.text);
    }

    // [Optional] account related
    account = {

        /**
         * [Optional] login with webview
         */
        loginWithWebview: {
            url: "https://forums.e-hentai.org/index.php?act=Login&CODE=00",
            /**
             * check login status
             * @param url {string} - current url
             * @param title {string} - current title
             * @returns {boolean} - return true if login success
             */
            checkStatus: (url, title) => {
                return title === "E-Hentai Forums";
            },
            onLoginSuccess: async () => {
                let cookies = await Network.getCookies("https://forums.e-hentai.org")
                cookies.forEach((cookie) => {
                    cookie.domain = ".exhentai.org"
                })
                Network.setCookies("https://exhentai.org", cookies)
            },
        },

        loginWithCookies: {
            fields: [
                "ipb_member_id",
                "ipb_pass_hash",
                "igneous",
                "star",
            ],
            /**
             * Validate cookies, return false if cookies are invalid.
             *
             * Use `Network.setCookies` to set cookies before validate.
             * @param values {string[]} - same order as `fields`
             * @returns {Promise<boolean>}
             */
            validate: async (values) => {
                if (values.length !== 4) {
                    return false
                }
                if (values[0].length === 0 || values[1].length === 0) {
                    return false
                }
                let cookies = []
                for (let i = 0; i < values.length; i++) {
                    cookies.push(new Cookie({
                        name: this.account.loginWithCookies.fields[i],
                        value: values[i],
                        domain: ".e-hentai.org"
                    }))
                    cookies.push(new Cookie({
                        name: this.account.loginWithCookies.fields[i],
                        value: values[i],
                        domain: ".exhentai.org"
                    }))
                }
                Network.deleteCookies('https://e-hentai.org')
                Network.setCookies('https://e-hentai.org', cookies)
                let res = await Network.get(
                    "https://forums.e-hentai.org/",
                    {
                        "referer": "https://forums.e-hentai.org/index.php?",
                        "accept":
                            "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
                        "accept-encoding": "gzip, deflate, br",
                        "accept-language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7"
                    });
                if (res.status !== 200) {
                    return false
                }
                let document = new HtmlDocument(res.body)
                let name = document.querySelector("div#userlinks > p.home > b > a");
                document.dispose()
                return name != null
            }
        },

        /**
         * logout function, clear account related data
         */
        logout: () => {
            Network.deleteCookies("https://e-hentai.org");
            Network.deleteCookies("https://forums.e-hentai.org");
            Network.deleteCookies("https://exhentai.org");
        },

        // {string?} - register url
        registerWebsite: null
    }

    get baseUrl() {
        return 'https://' + this.loadSetting("domain");
    }

    get apiUrl() {
        return this.baseUrl.includes("exhentai") ? "https://exhentai.org/api.php" : "https://api.e-hentai.org/api.php"
    }

    getStarsFromPosition(position) {
        let i = 0;
        while (position[i] !== ";") {
            i++;
            if (i === position.length) {
                break;
            }
        }
        switch (position.substring(0, i)) {
            case "background-position:0px -1px":
                return 5;
            case "background-position:0px -21px":
                return 4.5;
            case "background-position:-16px -1px":
                return 4;
            case "background-position:-16px -21px":
                return 3.5;
            case "background-position:-32px -1px":
                return 3;
            case "background-position:-32px -21px":
                return 2.5;
            case "background-position:-48px -1px":
                return 2;
            case "background-position:-48px -21px":
                return 1.5;
            case "background-position:-64px -1px":
                return 1;
            case "background-position:-64px -21px":
                return 0.5;
        }
        return 0.5;
    }

    async onLoadFailed() {
        let cookies = await Network.getCookies('https://e-hentai.org')
        cookies.forEach((c) => {
            c.domain = '.exhentai.org'
        })
        cookies.filter((item) => item.name !== 'igneous')
        Network.deleteCookies('https://exhentai.org')
        Network.setCookies('https://exhentai.org', cookies)
        throw `You may not have permission to access this page. Please check your network or try to login again.`
    }

    /**
     * e-hentai prints upload dates as `YYYY-MM-DD HH:MM`. The list parsers used
     * `Date.parse` to spot the date cell, which means running the date parser
     * over every candidate string in a row — expensive, and source JS runs on
     * the app's UI thread. A prefix test is enough.
     */
    _dateLikeRE = /^\d{4}-\d{2}-\d{2}/

    /**
     * Decode the few entities that show up in list markup.
     *
     * The DOM accessors used to hand back already-decoded text; scanning raw
     * HTML means doing it here. `&amp;` has to be last or `&amp;lt;` would turn
     * into `<`.
     */
    unescapeHtml(text) {
        return text
            .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
            .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
            .replace(/&quot;/g, "\"")
            .replace(/&#039;/g, "'")
            .replace(/&apos;/g, "'")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&amp;/g, "&")
    }

    /**
     * Extended-layout row -> the arguments for `listComic`.
     *
     * This is the branch e-hentai and exhentai actually serve for search
     * results, so it runs once per artist on every bulk scan. It is parsed
     * from the row's `innerHTML` because every DOM accessor is a synchronous
     * call into the app: `querySelector`, `getText` and `getAttributes` all
     * hop from the JS engine to the UI thread and back, and a row needed about
     * forty of them (one per tag for the tag list alone). Reading the HTML once
     * costs a single hop per row.
     *
     * @param html {string}
     * @returns {object?} null when the row has no gallery link
     */
    parseExtendedRow(html) {
        let pick = (re) => {
            let m = re.exec(html)
            return m ? m[1] : null
        }
        let id = pick(/<a href="(https?:\/\/[^"]*\/g\/[^"]+)"/)
        if (id == null) {
            return null
        }
        let cover = pick(/<img[^>]*\ssrc="([^"]+)"/)
        if (cover == null || cover.indexOf("data:") === 0) {
            cover = pick(/<img[^>]*\sdata-src="([^"]+)"/) ?? cover ?? ""
        }
        let title = pick(/class="glink">([^<]*)</)
        let tags = []
        let tagRE = /class="gtl?" title="([^"]*)"/g
        let match
        while ((match = tagRE.exec(html)) !== null) {
            tags.push(this.unescapeHtml(match[1]))
        }
        let languageTag = tags.find((e) => e.startsWith("language:") && !e.includes("translated"))
        return {
            id: id,
            title: title == null ? "Unknown" : this.unescapeHtml(title).trim(),
            cover: cover,
            tags: tags,
            time: (pick(/id="posted_\d+"[^>]*>([^<]*)</) ?? "Unknown").trim(),
            stars: this.getStarsFromPosition(pick(/class="ir" style="([^"]*)"/) ?? ""),
            uploader: this.unescapeHtml(pick(/\/uploader\/[^"]*">([^<]*)</) ?? "Unknown"),
            language: languageTag == null ? null : languageTag.split(":")[1].trim(),
        }
    }

    /**
     *
     * @param url {string}
     * @param isLeaderBoard {boolean}
     * @returns {Promise<{comics: Comic[], next: string?}>}
     */

    /// App may pass next token "__seek__:yyyy-MM-dd" to jump by date (EH official seek=).
    enableDateSeek = true

    parseSeekToken(next) {
        if (typeof next === "string" && next.indexOf("__seek__:") === 0) {
            return { seek: next.substring(9), next: null };
        }
        return { seek: null, next: next };
    }

    appendSeek(url, seek) {
        if (!seek) return url;
        let sep = url.indexOf("?") >= 0 ? "&" : "?";
        return url + sep + "seek=" + encodeURIComponent(seek);
    }

    /**
     * Artist/author from EH tag titles (e.g. "artist:foo"), shown in the list
     * "作者" row. Galleries without artist/author fall back to the group
     * (circle) name; galleries with neither stay empty (row is hidden).
     */
    authorsFromTags(tags) {
        let names = [];
        for (let tag of tags || []) {
            let i = tag.indexOf(":");
            if (i < 0) continue;
            let ns = tag.substring(0, i).trim().toLowerCase();
            if (ns === "artist" || ns === "author") {
                let v = tag.substring(i + 1).trim();
                if (v && names.indexOf(v) < 0) names.push(v);
            }
        }
        if (names.length === 0) {
            for (let tag of tags || []) {
                let i = tag.indexOf(":");
                if (i < 0) continue;
                let ns = tag.substring(0, i).trim().toLowerCase();
                if (ns === "group") {
                    let v = tag.substring(i + 1).trim();
                    if (v && names.indexOf(v) < 0) names.push(v);
                }
            }
        }
        return names;
    }

    /**
     * List-card Comic: real artists as subtitle, upload time as time: tag,
     * no maxPage (hides 页数). Uploader kept only as uploader: tag.
     */
    listComic(args) {
        let tags = Array.isArray(args.tags) ? args.tags.slice() : [];
        let authors = this.authorsFromTags(tags);
        let time = args.time;
        if (time && time !== "Unknown") {
            let hasTime = tags.some((tag) => {
                let ns = tag.split(":")[0].trim().toLowerCase();
                return ns === "time" || ns === "date" || ns === "update";
            });
            if (!hasTime) {
                tags.push("time:" + time);
            }
        }
        let uploader = args.uploader;
        if (uploader && uploader !== "Unknown" && uploader !== "") {
            let hasUp = tags.some((tag) =>
                tag.toLowerCase().indexOf("uploader:") === 0
            );
            if (!hasUp) {
                tags.push("uploader:" + uploader);
            }
        }
        return new Comic({
            id: args.id,
            title: args.title,
            subTitle: authors.length > 0 ? authors.join(", ") : "",
            cover: args.cover,
            tags: tags,
            description: time && time !== "Unknown" ? time : "",
            stars: args.stars,
            language: args.language || null,
        });
    }

    async getGalleries(url, isLeaderBoard) {
        try {
            this.checkEHEvent();
        } catch (_) {}
        let t = isLeaderBoard ? 1 : 0;
        let res
        try {
            res = await Network.get(url, {});
        }
        catch (e) {
            if(e.toString().toLowerCase().includes("redirect")) {
                await this.onLoadFailed()
            }
            throw e
        }
        if (res.status !== 200) {
            throw `Invalid status code: ${res.status}`
        }
        if(res.body.trim().length === 0) {
            await this.onLoadFailed()
        }
        if(res.body[0] !== '<') {
            if(res.body.includes("IP")) {
                throw "Your IP address has been banned"
            }
            throw "Failed to load page"
        }
        let document = new HtmlDocument(res.body);
        let galleries = [];

        // Only one of the four layouts is on the page, but this used to run a
        // whole-document selector scan for each of them: four full walks of a
        // search page that can run to several hundred KB. Source JS executes on
        // the app's UI thread, so those walks are what stall the interface.
        // Detect the layout once and parse the rows of that layout only.
        let compactRows = document.querySelectorAll("table.itg.gltc > tbody > tr");
        let thumbRows = compactRows.length > 0 ? [] : document.querySelectorAll("div.gl1t");
        let extendedRows = compactRows.length > 0 || thumbRows.length > 0
            ? []
            : document.querySelectorAll("table.itg.glte > tbody > tr");
        let minimalRows = compactRows.length > 0 || thumbRows.length > 0 || extendedRows.length > 0
            ? []
            : document.querySelectorAll("table.itg.gltm > tbody > tr");

        // compact mode
        for (let item of compactRows) {
            try {
                // Each `.children` access crosses into the app and builds a new
                // list, so the row's children are hoisted instead of re-read.
                let ch = item.children;
                let info = ch[1 + t].children;
                let main = ch[2 + t].children;
                let type = ch[0 + t].children[0].text;
                let time = info[2].children[0].text;
                let stars = this.getStarsFromPosition(info[2].children[1].attributes["style"])
                let cover = info[1].children[0].children[0].attributes["src"];
                if (cover[0] === 'd') {
                    cover = info[1].children[0].children[0].attributes["data-src"];
                }
                let title = main[0].children[0].text;
                let link = main[0].attributes["href"];
                let uploader = "";
                let pages = 0;
                try {
                    if (url.includes("/favorites.php")) {
                        pages = Number(info[1].children[1].children[1].children[1].text.match(/\d+/)[0]);
                    } else {
                        pages = Number(ch[3 + t].children[1].text.match(/\d+/)[0]);
                        uploader = ch[3 + t].children[0].children[0].text;
                    }
                } catch(e) {}
                let tags = [];
                let language = null
                for (let node of main[0].children[1].children) {
                    let tag = node.attributes["title"]
                    if (tag.startsWith("language:")) {
                        let l = tag.split(":")[1].trim()
                        language = l === 'translated' ? language : l
                        continue
                    }
                    tags.push(tag)
                }
                galleries.push(this.listComic({
                    id: link,
                    title: title,
                    cover: cover,
                    tags: tags,
                    time: time,
                    stars: stars,
                    language: language,
                    uploader: uploader,
                }));
            } catch(e) {
            }
        }

        // Thumbnail mode
        for (let item of thumbRows) {
            try {
                let title = item.querySelector("a")?.text ?? "Unknown";
                let time = item.querySelectorAll("div.gl5t > div > div").find((element) => this._dateLikeRE.test(element.text))?.text;
                let coverPath = item.querySelector("img")?.attributes["src"] ?? "";
                let stars = this.getStarsFromPosition(item.querySelector("div.gl5t > div > div.ir")?.attributes["style"] ?? "");
                let link = item.querySelector("a")?.attributes["href"] ?? "";
                galleries.push(this.listComic({
                    id: link,
                    title: title,
                    cover: coverPath,
                    tags: [],
                    time: time,
                    stars: stars,
                    uploader: "",
                }));
            } catch (e) {
                //忽视
            }
        }

        // Extended mode
        for (let item of extendedRows) {
            try {
                // One `innerHTML` hop per row instead of ~40 DOM accessor hops.
                let row = this.parseExtendedRow(item.innerHTML)
                if (row == null) {
                    continue
                }
                galleries.push(this.listComic(row))
            } catch (e) {
                //忽视
            }
        }

        // minimal mode
        for (let item of minimalRows) {
            try {
                let title = item.querySelector("td.gl3m > a > div.glink")?.text ?? "Unknown";
                let time = item.querySelectorAll("td.gl2m > div").find((element) => this._dateLikeRE.test(element.text))?.text ?? "Unknown";
                let uploader = item.querySelector("td.gl5m > div > a")?.text ?? "Unknown";
                let coverPath = item.querySelector("td.gl2m > div > div > img")?.attributes["src"];
                if (coverPath[0] === 'd') {
                    coverPath = item.querySelector("td.gl2m > div > div > img")?.attributes["data-src"];
                }
                let stars = this.getStarsFromPosition(item.querySelector("td.gl4m > div.ir")?.attributes["style"] ?? "");
                let link = item.querySelector("td.gl3m > a")?.attributes["href"] ?? "";
                galleries.push(this.listComic({
                    id: link,
                    title: title,
                    cover: coverPath,
                    tags: [],
                    time: time,
                    stars: stars,
                    uploader: uploader,
                }))
            } catch (e) {
                //忽视
            }
        }

        let nextButton = document.querySelector("a#dnext");
        let next = nextButton?.attributes["href"]

        // The app keeps parsed documents alive until nine of them pile up, and
        // each one holds a whole DOM tree for a page that can run to hundreds
        // of KB. Releasing it here is what keeps a long scan from carrying a
        // dozen of them around (and paying for the GC pauses that follow).
        document.dispose()

        return {
            comics: galleries,
            next: next
        }
    }

    // explore page list
    explore = [
        {
            // title of the page.
            // title is used to identify the page, it should be unique
            title: "eh latest",

            /// multiPartPage or multiPageComicList or mixed
            type: "multiPageComicList",

            loadNext: (next) => {
                let parsed = this.parseSeekToken(next);
                let url = this.appendSeek(this.baseUrl, parsed.seek);
                return this.getGalleries(parsed.next ?? url, false);
            }
        },
        {
            // title of the page.
            // title is used to identify the page, it should be unique
            title: "eh popular",

            /// multiPartPage or multiPageComicList or mixed
            type: "multiPageComicList",

            loadNext: (next) => {
                let parsed = this.parseSeekToken(next);
                let url = this.appendSeek(`${this.baseUrl}/popular`, parsed.seek);
                return this.getGalleries(parsed.next ?? url, false);
            }
        },
        {
            // title of the page.
            // title is used to identify the page, it should be unique
            title: "eh watched",

            /// multiPartPage or multiPageComicList or mixed
            type: "multiPageComicList",

            loadNext: async (next) => {
                if (!this.isLogged) {
                    UI.showMessage("Need login first");
                    return {
                        comics: [],
                        next: null
                    };
                }
                let parsed = this.parseSeekToken(next);
                let url = this.appendSeek(`${this.baseUrl}/watched`, parsed.seek);
                return this.getGalleries(parsed.next ?? url, false);
            }
        },
    ]

    // categories
    category = {
        /// title of the category page, used to identify the page, it should be unique
        title: "ehentai",
        parts: [],
        // enable ranking page
        enableRankingPage: true,
    }

    /// category comic loading related
    categoryComics = {
        ranking: {
            // For a single option, use `-` to separate the value and text, left for value, right for text
            options: [
                "15-yesterday",
                "13-month",
                "12-year",
                "11-all"
            ],
            /**
             * load ranking comics
             * @param option {string} - option from optionList
             * @param page {number} - page number
             * @returns {Promise<{comics: Comic[], maxPage: number}>}
             */
            load: async (option, page) => {
                let res = await this.getGalleries(`https://e-hentai.org/toplist.php?tl=${option}&p=${page-1}`, true);
                let comics = res.comics
                if(this.loadSetting('domain') === 'exhentai.org') {
                    comics.forEach((e) => {
                        e.id = e.id.replace('e-hentai', 'exhentai')
                    })
                }
                return {
                    comics: comics,
                    maxPage: 200,
                }
            }
        }
    }

    /// search related
    search = {
        /**
         * load search result with next page token
         * @param keyword {string}
         * @param options {(string)[]} - options from optionList
         * @param next {string | null}
         * @returns {Promise<{comics: Comic[], maxPage: number}>}
         */
        loadNext: async (keyword, options, next) => {
            let parsed = this.parseSeekToken(next);
            next = parsed.next;
            let seek = parsed.seek;
            let category = JSON.parse(options[0]);
            let stars = options[1];
            let language = options[2];
            let fcats = 1023
            if (!Array.isArray(category)) {
                category = [category];
            }
            for(let c of category) {
                fcats -= 1 << Number(c)
            }
            if(language && !keyword.includes("language:")) {
                keyword += ` language:${language}`
            }
            let url = `${this.baseUrl}/?f_search=${encodeURIComponent(keyword)}`
            if(fcats) {
                url += `&f_cats=${fcats}`
            }
            if(stars) {
                url += `&f_srdd=${stars}`
            }
            url = this.appendSeek(url, seek);
            return this.getGalleries(next ?? url, false);
        },

        // provide options for search
        optionList: [
            {
                // type: select, multi-select, dropdown
                type: "multi-select",
                // For a single option, use `-` to separate the value and text, left for value, right for text
                options: [
                    "0-Misc",
                    "1-Doujinshi",
                    "2-Manga",
                    "3-Artist CG",
                    "4-Game CG",
                    "5-Image Set",
                    "6-Cosplay",
                    "7-Asian Porn",
                    "8-Non-H",
                    "9-Western",
                ],
                // option label
                label: "Category",
                // default selected options
                default: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
            },
            {
                // type: select, multi-select, dropdown
                // For select, there is only one selected value
                // For multi-select, there are multiple selected values or none. The `load` function will receive a json string which is an array of selected values
                // For dropdown, there is one selected value at most. If no selected value, the `load` function will receive a null
                type: "dropdown",
                // For a single option, use `-` to separate the value and text, left for value, right for text
                options: [
                    "-<none>",
                    "0-0",
                    "1-1",
                    "2-2",
                    "3-3",
                    "4-4",
                    "5-5",
                ],
                // option label
                label: "Min Stars",
            },
            {
                // type: select, multi-select, dropdown
                type: "dropdown",
                // For a single option, use `-` to separate the value and text, left for value, right for text
                options: [
                    "-<none>",
                    "chinese-Chinese",
                    "english-English",
                    "japanese-Japanese",
                ],
                // option label
                label: "Language",
            },
        ],

        // enable tags suggestions
        enableTagsSuggestions: true,
    }

    // favorite related
    favorites = {
        // whether support multi folders
        multiFolder: true,
        singleFolderForSingleComic: true,
        /**
         * add or delete favorite.
         * throw `Login expired` to indicate login expired, App will automatically re-login and re-add/delete favorite
         * @param comicId {string}
         * @param folderId {string}
         * @param isAdding {boolean} - true for add, false for delete
         * @param favoriteId {string?} - [Comic.favoriteId]
         * @returns {Promise<any>} - return any value to indicate success
         */
        addOrDelFavorite: async (comicId, folderId, isAdding, favoriteId) => {
            let parsed = this.parseUrl(comicId)
            let id = parsed.id
            let token = parsed.token
            if(isAdding) {
                let res = await Network.post(
                    `${this.baseUrl}/gallerypopups.php?gid=${id}&t=${token}&act=addfav`,
                    {
                        "Content-Type": "application/x-www-form-urlencoded",
                    },
                    `favcat=${folderId}&favnote=&apply=Add+to+Favorites&update=1`
                );
                if (res.status !== 200 || res.body.length === 0 || res.body[0] !== "<") {
                    throw "Failed to add favorite"
                }
                return "ok"
            } else {
                let res = await Network.post(
                    `${this.baseUrl}/gallerypopups.php?gid=${id}&t=${token}&act=addfav`,
                    {
                        "Content-Type": "application/x-www-form-urlencoded",
                    },
                    `favcat=favdel&favnote=&apply=Apply+Changes&update=1`
                );
                if (res.status !== 200 || res.body.length === 0 || res.body[0] !== "<") {
                    throw "Failed to delete favorite"
                }
                return "ok"
            }
        },
        /**
         * load favorite folders.
         * throw `Login expired` to indicate login expired, App will automatically re-login retry.
         * if comicId is not null, return favorite folders which contains the comic.
         * @param comicId {string?}
         * @returns {Promise<{folders: {[p: string]: string}, favorited: string[]}>} - `folders` is a map of folder id to folder name, `favorited` is a list of folder id which contains the comic
         */
        loadFolders: async (comicId) => {
            try {
                this.checkEHEvent();
            } catch (_) {}
            let res = await Network.get(`${this.baseUrl}/favorites.php`, {});
            if (res.status !== 200) {
                throw `Invalid status code: ${res.status}`
            }
            let document = new HtmlDocument(res.body);
            let folders = new Map();
            folders.set("-1", "All")
            let sum = 0;
            for (let item of document.querySelectorAll("div.fp")) {
                if (item.text === "Show All Favorites") continue;
                let name = item.children[2]?.text ?? `Favorite ${folders.size}`
                let length = item.children[0]?.text;
                if(length) {
                    name += ` (${length})`
                    sum += +length
                }
                folders.set((folders.size-1).toString(), name)
            }
            folders.set("-1", `All (${sum})`)
            document.dispose()
            let favorited = []
            if(comicId) {
                let comic = await this.comic.loadInfo(comicId)
                if(comic.isFavorite) {
                    favorited.push(comic.folder)
                }
            }
            return {
                folders: folders,
                favorited: favorited
            }
        },
        loadNext: async (next, folder) => {
            let parsed = this.parseSeekToken(next);
            next = parsed.next;
            let seek = parsed.seek;
            let url = `${this.baseUrl}/favorites.php`;
            if(folder !== '-1') {
                url += `?favcat=${folder}`
            }
            url = this.appendSeek(url, seek);
            return this.getGalleries(next ?? url, false);
        }
    }

    /// single comic related
    comic = {
        /**
         * load comic info
         * @param id {string}
         * @returns {Promise<ComicDetails>}
         */
        loadInfo: async (id) => {
            try {
                this.checkEHEvent();
            } catch (_) {}
            let res = await Network.get(id, {
                'cookie': 'nw=1'
            });
            if (res.status !== 200) {
                throw `Invalid status code: ${res.status}`
            }
            if(res.body.trim().length === 0) {
                throw `Exception: empty data\nYou may not have permission to access this page.`
            }
            let document = new HtmlDocument(res.body);

            if (this.isLogged && this.loadSetting("hvevent")) {
                const eventPane = document.getElementById("eventpane");
                if (eventPane != null) {
                    const hvUrl = eventPane.querySelector('div > a')?.attributes['href'];
                    if (hvUrl != null) {
                        UI.showDialog(
                            "HentaiVerse",
                            this.translate("hentaiverse"),
                            [
                                {
                                    text: this.translate("cancel"),
                                    callback: () => {}
                                },
                                {
                                    text: this.translate("fight"),
                                    callback: () => {
                                        UI.launchUrl(hvUrl);
                                    }
                                }
                            ]
                        );
                    }
                }
            }

            let tags = new Map();
            for(let tr of document.querySelectorAll("div#taglist > table > tbody > tr")) {
                try {
                    let ns = tr.children[0].text.trim();
                    ns = ns.substring(0, ns.length - 1);
                    let values = tr.children[1].children.map((e) => {
                        // onclick 缺失/节点结构变化的兼容：优先 onclick（完整 ns:value），
                        // 回退 title 属性，再回退文本
                        let el = e.children.length > 0 ? e.children[0] : e;
                        let raw = el.attributes["onclick"] ?? e.attributes["onclick"];
                        if (raw) {
                            let part = raw.split(":")[1];
                            if (part !== undefined) {
                                let v = part.split("'")[0];
                                if (v) return v;
                            }
                        }
                        let title = el.attributes["title"] ?? e.attributes["title"];
                        if (title && title.includes(":")) {
                            return title.substring(title.indexOf(":") + 1);
                        }
                        return (el.text ?? e.text ?? "").trim();
                    });
                    if (ns) {
                        tags.set(ns, values);
                    }
                } catch (e) {}
            }

            let maxPage = "1"
            for(let element of document.querySelectorAll("td.gdt2")) {
                if (element.text.includes("page")) {
                    maxPage = element.text.match(/\d+/)[0];
                }
            }

            let isFavorited = true;
            if(document.querySelector("a#favoritelink")?.text === " Add to Favorites") {
                isFavorited = false;
            }
            let folder = null
            if(isFavorited) {
                let position = document
                    .querySelector("div#fav")
                    .children[0]
                    .attributes["style"]
                    .split("background-position:0px -")[1]
                    .split("px;")[0];
                folder = (Number(position-2) / 19).toString()
            }

            let coverPath = document.querySelector("div#gleft > div#gd1 > div").attributes["style"];
            coverPath = RegExp("https?://([-a-zA-Z0-9.]+(/\\S*)?\\.(?:jpg|jpeg|gif|png|webp))").exec(coverPath)[0];

            let uploader = document.getElementById("gdn")?.children[0]?.text

            let stars = Number(document.getElementById("rating_label")?.text?.split(':')?.at(1)?.trim());

            let category = document.querySelector("div.cs").text;
            tags.set("Category", [category])

            if (uploader) {
                tags.set("uploader", [uploader]);
            }

            // 没有作者但有社团（group）时，把社团名移入 author 命名空间：
            // 详情页会显示在"作者"栏（从"标签"行移走）。两者都没有就保持
            // 原样——App 端不会再回退到 subTitle/uploader，作者行直接隐藏。
            if(![...tags.keys()].some((k) => {
                let key = k.toLowerCase();
                return key === "artist" || key === "author";
            })) {
                let group = tags.get("group")?.[0];
                if (group) {
                    tags.delete("group");
                    tags.set("author", [group]);
                }
            }

            let time = document.querySelector("div#gdd > table > tbody > tr > td.gdt2").text

            let script = document.querySelectorAll("script").find((e) => e.text.includes("var token"));
            let reg = RegExp("var\\s+(\\w+)\\s*=\\s*(.*?);", "g");
            let variables = new Map();
            for(let match of script.text.matchAll(reg)) {
                variables.set(match[1], match[2]);
            }

            let title = document.querySelector("h1#gn").text;
            let subtitle = document.querySelector("h1#gj")?.text;
            if(subtitle != null && subtitle.trim() === "") {
                subtitle = null;
            }
            let comments = this.comic.parseComments(document)

            let comic = new ComicDetails({
                id: id,
                title: title,
                subTitle: subtitle,
                cover: coverPath,
                tags: tags,
                stars: stars,
                maxPage: Number(maxPage),
                isFavorite: isFavorited,
                uploader: uploader,
                uploadTime: time,
                url: id,
                comments: comments.comments,
            })

            comic.folder = folder
            comic.token = variables.get("token")
            this.apikey = variables.get("apikey")
            if(this.apikey[0] === '"') {
                this.apikey = this.apikey.substring(1, this.apikey.length - 1)
            }
            this.uid = variables.get("apiuid")

            document.dispose()

            return comic;
        },
        /**
         * [Optional] load thumbnails of a comic
         * @param id {string}
         * @param next {string?} - next page token, null for first page
         * @returns {Promise<{thumbnails: string[], next: string?, urls: string[]}>} - `next` is next page token, null for no more
         */
        loadThumbnails: async (id, next) => {
            let url = id
            if(next != null) {
                url += `?p=${next}`
            }
            let res = await Network.get(url, {
                'cache-time': 'long',
                'prevent-parallel': 'true',
                'cookie': 'nw=1'
            });
            if(res.status !== 200) {
                throw `Invalid status code: ${res.status}`
            }
            let document = new HtmlDocument(res.body);
            /**
             * @param e {HtmlElement}
             */
            let parseImageUrl = (e) => {
                let style = e.attributes['style'];
                let width = Number(style.split('width:')[1].split('px')[0])
                let height = Number(style.split('height:')[1].split('px')[0])
                let r = style.split("background:transparent url(")[1]
                let url = r.split(")")[0]
                let range = '';
                if(r.includes('px')) {
                    let position = Number(r.split(') -')[1].split('px')[0])
                    range += `x=${position}-${position + width}`
                }
                if (height)  range += `${range ? "&" : ""}y=0-${height}`;
                if (range)  url += `@${range}`;
                return url;
            };
            let images = document.querySelectorAll("div.gdtm > div").map((e) => {
                return parseImageUrl(e)
            });
            images.push(...document.querySelectorAll("div.gdtl > a > img").map((e) => e.attributes["src"]))
            if(images.length === 0) {
                for(let e of document.querySelectorAll("div.gt100 > a > div")
                    .map(e => e.children.length === 0 ? e : e.children[0])) {
                    images.push(parseImageUrl(e))
                }
                for(let e of document.querySelectorAll("div.gt200 > a > div")
                    .map(e => e.children.length === 0 ? e : e.children[0])) {
                    images.push(parseImageUrl(e))
                }
            }
            let urls = document.querySelectorAll("table.ptb > tbody > tr > td > a").map((e) => e.attributes["href"])
            let pageNumbers = urls.map((e) => {
                let n = Number(e.split("=")[1])
                if(isNaN(n)) {
                    return 0
                }
                return n
            })
            let maxPage = Math.max(...pageNumbers)
            let current = 0
            if(next) {
                current = Number(next)
            }
            current += 1
            if(current > maxPage) {
                current = null
            } else {
                current = current.toString()
            }
            let _urls = document.querySelectorAll("div#gdt a").map((e) => e.attributes["href"])
            document.dispose()
            return {
                thumbnails: images,
                urls: _urls,
                next: current
            }
        },

        /**
         * rate a comic
         * @param id
         * @param rating {number} - [0-10] app use 5 stars, 1 rating = 0.5 stars,
         * @returns {Promise<any>}
         */
        starRating: async (id, rating) => {
            let res = await Network.post(this.apiUrl, {
                'Content-Type': 'application/json'
            }, {
                'gid': this.parseUrl(id).id,
                'token': this.parseUrl(id).token,
                'method': 'rategallery',
                'rating': rating,
                'apikey': this.apikey,
                'apiuid': this.uid,
            })
            if(res.status !== 200) {
                throw `Invalid status code: ${res.status}`
            }
            return 'ok'
        },

        getKey: async (url) => {
            let res = await Network.get(url, {
                'cache-time': 'long',
                'prevent-parallel': 'true',
            })
            let document = new HtmlDocument(res.body)
            let script = document.querySelectorAll("script").find((e) => e.text.includes("showkey"));
            if(script) {
                let reg = RegExp("showkey=\"(.*?)\"", "g");
                let match = reg.exec(script.text)
                return {
                    'showkey': match[1]
                }
            }
            script = document.querySelectorAll("script").find((e) => e.text.includes("mpvkey"))?.text;
            document.dispose()
            if(script) {
                let mpvkey = script.split(';').find((e) => e.includes("mpvkey")).replaceAll(' ', '').split('=')[1].replaceAll('"', '');
                let imageList = script.split(';').find((e) => e.includes("imagelist")).replaceAll(' ', '').split('=')[1];
                return {
                    'mpvkey': mpvkey,
                    'imageKeys': JSON.parse(imageList).map((e) => e["k"])
                }
            }
            throw "Failed to get key"
        },
        /**
         * load images of a chapter
         * @param comicId {string}
         * @param epId {string?}
         * @returns {Promise<{images: string[]}>}
         */
        loadEp: async (comicId, epId) => {
            let comic = await this.comic.loadInfo(comicId)
            return {
                images: Array.from({length: comic.maxPage}, (_, i) => i.toString())
            }
        },
        /**
         * [Optional] provide configs for an image loading
         * @param image
         * @param comicId
         * @param epId
         * @param nl
         * @returns {{}}
         */
        onImageLoad: async (image, comicId, epId, nl) => {
            let first = await this.comic.loadThumbnails(comicId)
            let key = await this.comic.getKey(first.urls[0])
            let page = Number(image)

            let getImageFromApi = async (nl) => {
                if(key.mpvkey) {
                    let res = await Network.post(this.apiUrl, {
                        'Content-Type': 'application/json',
                    }, {
                        'gid': this.parseUrl(comicId).id,
                        "imgkey": key.imageKeys[page],
                        "method": "imagedispatch",
                        "page": Number(image) + 1,
                        "mpvkey": key.mpvkey,
                        "nl": nl,
                    })
                    let json = JSON.parse(res.body)
                    return {
                        url: json.i.toString(),
                        nl: json.s.toString()
                    }
                } else {
                    let parseImageKeyFromUrl = (url) => {
                        return url.split("/")[4]
                    }

                    let url = ''
                    if(page < first.thumbnails.length) {
                        url = first.urls[page]
                    } else {
                        let onePageLength = first.thumbnails.length
                        let shouldLoadPage = Math.floor(page / onePageLength)
                        let index = page % onePageLength
                        let thumbnails =
                            await this.comic.loadThumbnails(comicId, shouldLoadPage.toString())
                        url = thumbnails.urls[index]
                    }

                    let res = await Network.post(this.apiUrl, {
                        'Content-Type': 'application/json',
                    }, {
                        'gid': this.parseUrl(comicId).id,
                        "imgkey": parseImageKeyFromUrl(url),
                        "method": "showpage",
                        "page": page + 1,
                        "showkey": key.showkey,
                        "nl": nl,
                    })
                    let json = JSON.parse(res.body)
                    let i6 = json.i6
                    let reg = RegExp("nl\\('(.+?)'\\)").exec(i6)
                    nl = reg[1]
                    let image = json.i3
                    image = image.substring(image.indexOf("src=\"") + 5, image.indexOf("\" style"))
                    return {
                        url: image,
                        nl: nl
                    }
                }
            }

            let res = await getImageFromApi(nl)

            let onLoadFailed = null

            if(res.nl) {
                onLoadFailed = async () => {
                    return this.comic.onImageLoad(image, comicId, epId, res.nl)
                }
            }

            return {
                url: res.url,
                headers: {
                    'referer': this.baseUrl,
                },
                onLoadFailed: onLoadFailed,
            }
        },
        /**
         * [Optional] provide configs for a thumbnail loading
         * @param url {string}
         * @returns {{}}
         */
        onThumbnailLoad: (url) => {
            if(url.includes('s.exhentai.org')) {
                url = url.replace("s.exhentai.org", "ehgt.org")
            }
            return {
                url: url,
                headers: {
                    'referer': this.baseUrl,
                }
            }
        },
        parseComments: (document) => {
            let comments = []
            for(let c of document.querySelectorAll('div.c1')) {
                let name = c.querySelector('div.c3 > a')?.text ?? ""
                let time = c.querySelector('div.c3')?.text?.split("Posted on")?.at(1)?.split('by')?.at(0)?.trim() ?? 'unknown'
                let content = ''
                if(typeof appVersion) {
                    // since 1.0.6, [appVersion] field is available and rich comment is supported
                    content = c.querySelector('div.c6').innerHTML
                } else {
                    content = c.querySelector('div.c6').text
                }
                let score = Number(c.querySelector('div.c5 > span')?.text)
                if(isNaN(score)) {
                    score = null
                }
                let id = c.previousElementSibling?.attributes['name']?.match(/\d+/)[0] ?? '0'
                let isUp = c.querySelector(`a#comment_vote_up_${id}`)?.attributes['style']?.length > 0
                let isDown = c.querySelector(`a#comment_vote_down_${id}`)?.attributes['style']?.length > 0

                comments.push(new Comment({
                    id: id,
                    content: content,
                    time: time,
                    userName: name,
                    score: score,
                    voteStatus: isUp ? 1 : isDown ? -1 : 0,
                }))
            }

            return {
                comments: comments,
                maxPage: 1
            }
        },
        /**
         * [Optional] load comments
         * @param comicId {string}
         * @param subId {string?} - ComicDetails.subId
         * @param page {number}
         * @param replyTo {string?} - commentId to reply, not null when reply to a comment
         * @returns {Promise<{comments: Comment[], maxPage: number?}>}
         */
        loadComments: async (comicId, subId, page, replyTo) => {
            let res = await Network.get(`${comicId}?hc=1`, {
                'cookie': 'nw=1'
            });
            if(res.status !== 200) {
                throw `Invalid status code: ${res.status}`
            }
            let document = new HtmlDocument(res.body)
            let result = this.comic.parseComments(document)
            document.dispose()
            return result
        },
        /**
         * [Optional] send a comment, return any value to indicate success
         * @param comicId {string}
         * @param subId {string?} - ComicDetails.subId
         * @param content {string}
         * @param replyTo {string?} - commentId to reply, not null when reply to a comment
         * @returns {Promise<any>}
         */
        sendComment: async (comicId, subId, content, replyTo) => {
            let res = await Network.post(comicId, {
                'Content-Type': 'application/x-www-form-urlencoded',
                'referer': comicId,
            }, `commenttext_new=${encodeURIComponent(content)}`)
            if(res.status >= 400) {
                throw `Invalid status code: ${res.status}`
            }
            let document = new HtmlDocument(res.body)
            if(document.querySelector('p.br')) {
                throw document.querySelector('p.br').text
            }
            return 'ok'
        },
        /**
         * [Optional] vote a comment
         * @param id {string} - comicId
         * @param subId {string?} - ComicDetails.subId
         * @param commentId {string} - commentId
         * @param isUp {boolean} - true for up, false for down
         * @param isCancel {boolean} - true for cancel, false for vote
         * @returns {Promise<number>} - new score
         */
        voteComment: async (id, subId, commentId, isUp, isCancel) => {
            if(this.apikey == null || this.uid == null) {
                throw "Login required"
            }

            let res = await Network.post(this.apiUrl, {
                'Content-Type': 'application/json'
            }, {
                'gid': this.parseUrl(id).id,
                'token': this.parseUrl(id).token,
                'method': 'votecomment',
                'comment_id': commentId,
                'comment_vote': isUp ? 1 : -1,
                'apikey': this.apikey,
                'apiuid': this.uid,
            })

            let json = JSON.parse(res.body)

            if(json.error) {
                throw json.error
            }

            return json.comment_score
        },
        archive: {
            getArchives: async (cid) => {
                let comicInfo = await this.comic.loadInfo(cid)
                let urlParseResult = this.parseUrl(cid)
                let gid = urlParseResult.id
                let token = urlParseResult.token
                let res = await Network.get(`${this.baseUrl}/archiver.php?gid=${gid}&token=${token}`, {})
                if(res.status !== 200) {
                    throw `Invalid status code: ${res.status}`
                }
                let document = new HtmlDocument(res.body)
                let body = document.querySelector("div#db")
                let index = this.baseUrl.includes("exhentai") ? 1 : 3
                
                let archives = []
                
                // Parse H@H Download options from the table
                let hathTable = document.querySelector("table");
                if (hathTable) {
                    let hathCells = hathTable.querySelectorAll("td");
                    for (let cell of hathCells) {
                        let link = cell.querySelector("a");
                        if (link) {
                            // Extract resolution from onclick attribute
                            let onclick = link.attributes["onclick"];
                            let resolutionMatch = onclick.match(/do_hathdl\('([^']+)'\)/);
                            if (resolutionMatch) {
                                let resolution = resolutionMatch[1];
                                let linkText = link.text;
                                let paragraphs = cell.querySelectorAll("p");
                                let size = paragraphs.length > 1 ? paragraphs[1].text : "Unknown";
                                let cost = paragraphs.length > 2 ? paragraphs[2].text : "Unknown";
                                
                                archives.push({
                                    id: `h@h_${resolution}`,
                                    title: `H@H ${linkText}`,
                                    description: `Size: ${size}, Cost: ${cost}`,
                                });
                            }
                        } else {
                            // Skip disabled options (N/A) - don't add them to the list
                            // This prevents users from accidentally selecting unavailable options
                            let paragraphs = cell.querySelectorAll("p");
                            if (paragraphs.length > 0) {
                                let size = paragraphs.length > 1 ? paragraphs[1].text : "N/A";
                                let cost = paragraphs.length > 2 ? paragraphs[2].text : "N/A";
                                
                                // Only add if both size and cost are available (not "N/A")
                                if (size !== "N/A" && cost !== "N/A") {
                                    let resolutionText = paragraphs[0].text;
                                    archives.push({
                                        id: `h@h_${resolutionText.toLowerCase().replace('x', '')}`,
                                        title: `H@H ${resolutionText}`,
                                        description: `Cost: ${cost}, Size: ${size}`,
                                    });
                                }
                                // If size or cost is "N/A", we simply skip this option
                            }
                        }
                    }
                }
                
                // Original Download
                let origin = body.children[index]?.children[0];
                if (origin) {
                    let originCost = origin.querySelector("div > strong")?.text || "Unknown";
                    let originSize = origin.querySelector("p > strong")?.text || "Unknown";
                    archives.push({
                        id: '0',
                        title: 'Original',
                        description: `Cost: ${originCost}, Size: ${originSize}`,
                    });
                }
                
                // Resample Download
                let resample = body.children[index]?.children[1];
                if (resample) {
                    let resampleCost = resample.querySelector("div > strong")?.text || "Unknown";
                    let resampleSize = resample.querySelector("p > strong")?.text || "Unknown";
                    archives.push({
                        id: '1',
                        title: 'Resample',
                        description: `Cost: ${resampleCost}, Size: ${resampleSize}`,
                    });
                }
                
                document.dispose()
                return archives
            },
            getDownloadUrl: async (cid, aid) => {
                let urlParseResult = this.parseUrl(cid)
                let gid = urlParseResult.id
                let token = urlParseResult.token
                
                // Handle H@H Download options
                if (aid.startsWith('h@h_')) {
                    let resolution = aid.substring(4); // Remove 'h@h_' prefix
                    
                    // For H@H downloads, send the command directly to archiver.php
                    let hathRes = await Network.post(`${this.baseUrl}/archiver.php?gid=${gid}&token=${token}`, {
                        "Content-Type": "application/x-www-form-urlencoded",
                    }, `hathdl_xres=${resolution}`)
                    
                    if (hathRes.status !== 200) {
                        throw `Failed to send H@H download command: ${hathRes.status}`
                    }
                    
                    // Parse response for any error messages
                    let hathDocument = new HtmlDocument(hathRes.body)
                    let errorElement = hathDocument.querySelector("p.br")
                    
                    if (errorElement) {
                        let errorMessage = errorElement.text
                        hathDocument.dispose()
                        
                        if (errorMessage.includes("H@H client")) {
                            throw "You need an H@H client associated with your account to use this feature"
                        } else if (errorMessage.includes("offline")) {
                            throw "Your H@H client appears to be offline. Please start it and try again"
                        } else if (errorMessage.includes("resolution")) {
                            throw "This gallery cannot be downloaded at the selected resolution"
                        } else {
                            throw errorMessage
                        }
                    }
                    
                    // Check for success message or assume success if no error
                    let successMessage = hathDocument.querySelector("p")?.text
                    hathDocument.dispose()
                    
                    let resolutionText = resolution === 'org' ? 'Original' : 
                                       resolution === '800' ? '800x' :
                                       resolution === '1280' ? '1280x' :
                                       resolution === '1920' ? '1920x' :
                                       resolution === '2560' ? '2560x' : resolution;
                    
                    // For H@H downloads, return a special value to indicate remote download
                    // This should close the window without creating a local download task
                    // let message = successMessage && successMessage.includes("successfully") 
                    //     ? `H@H download command sent successfully (${resolutionText}). Check your H@H client.`
                    //     : `H@H download command sent (${resolutionText}). Check your H@H client.`;
                    
                    // // Show success message to user
                    // UI.showMessage(message);
                    
                    // Return empty string to avoid type error and prevent download task creation
                    return "";
                }
                
                // Handle regular downloads (Original and Resample)
                let data;
                switch(aid) {
                    case '0':
                        data = "dltype=org&dlcheck=Download+Original+Archive";
                        break;
                    case '1':
                        data = "dltype=res&dlcheck=Download+Resample+Archive";
                        break;
                    default:
                        throw "Invalid archive type";
                }
                
                let res = await Network.post(`${this.baseUrl}/archiver.php?gid=${gid}&token=${token}`, {
                    "Content-Type": "application/x-www-form-urlencoded",
                }, data)
                if (res.status !== 200) {
                    throw `Invalid status code: ${res.status}`
                }
                let document = new HtmlDocument(res.body)
                let link = document.querySelector("a")?.attributes["href"]
                if(!link) {
                    throw "Failed to get download link"
                }
                let res2 = await Network.get(link, {
                    'http_client': 'dart:io' // The server is uncomfortable with the default client
                })
                document.dispose()
                document = new HtmlDocument(res2.body)
                let link2 = document.querySelector("a")?.attributes["href"]
                document.dispose()
                function getHost(url) {
                    const regex = /^(?:https?:\/\/)?(?:www\.)?([^\/]+)/i;
                    const match = url.match(regex);
                    return match ? match[1] : null;
                }
                let host = getHost(link)
                let resultLink = "https://" + host + link2
                let test = await Network.sendRequest('HEAD', resultLink, {
                    'http_client': 'dart:io',
                }, null)
                if(test.status === 410) {
                    throw "IP quota exhausted."
                }
                return resultLink
            },
        },
        /**
         * [Optional] Handle tag click event
         * @param namespace {string}
         * @param tag {string}
         * @returns {{action: string, keyword: string, param: string?}}
         */
        onClickTag: (namespace, tag) => {
            if (namespace == "Category") {
                const categories = ["misc", "doujinshi", "manga", "artist cg", "game cg", "image set", "cosplay", "asian porn", "non-h", "western"];
                return {
                    page: "search",
                    attributes: {
                        'keyword': "",
                        'options': [categories.indexOf(tag.toLowerCase()).toString(), "", ""]
                    }
                };
            }
            if(tag.includes(' ')) {
                tag = `"${tag}"`
            }
            return {
                // 'search' or 'category'
                action: 'search',
                keyword: `${namespace}:${tag}`,
                // {string?} only for category action
                param: null,
            }
        },
        /**
         * [Optional] Handle links
         */
        link: {
            /**
             * set accepted domains
             */
            domains: [
                'e-hentai.org',
                'exhentai.org'
            ],
            /**
             * parse url to comic id
             * @param url {string}
             * @returns {string | null}
             */
            linkToId: (url) => {
                if(url.includes('?')) {
                    url = url.split('?')[0]
                }
                let reg = RegExp("https?://(e-|ex)hentai.org/g/(\\d+)/(\\w+)/?$")
                let match = reg.exec(url)
                if(match) {
                    return `${this.baseUrl}/g/${match[2]}/${match[3]}/`
                }
                return null
            }
        },
        enableTagsTranslate: true,
    }


    /*
    [Optional] settings related
    Use this.loadSetting to load setting
    ```
    let setting1Value = this.loadSetting('setting1')
    console.log(setting1Value)
    ```
     */
    settings = {
        domain: {
            // title
            title: "domain",
            // type: input, select, switch
            type: "select",
            // options
            options: [
                {
                    value: 'e-hentai.org',
                },
                {
                    value: 'exhentai.org',
                },
            ],
            default: 'e-hentai.org',
        },
        ehevent: {
            title: "ehevent",
            type: "switch",
            default: false
        },
        hvevent: {
            title: "hvevent",
            type: "switch",
            default: false
        },
    }

    // [Optional] translations for the strings in this config
    translation = {
        'zh_CN': {
            "domain": "域名",
            "ehevent": "触发黎明事件",
            "hvevent": "提示HV遭遇战",
            "hentaiverse": "你遇到了怪物！",
            "fight":"战斗",
            "cancel":"取消",
            "language": "语言",
            "artist": "画师",
            "male": "男性",
            "female": "女性",
            "mixed": "混合",
            "other": "其它",
            "parody": "原作",
            "character": "角色",
            "group": "团队",
            "cosplayer": "Coser",
            "reclass": "重新分类",
            "uploader": "上传者",
            "Languages": "语言",
            "Artists": "画师",
            "Characters": "角色",
            "Groups": "团队",
            "Tags": "标签",
            "Parodies": "原作",
            "Categories": "分类",
            "Category": "分类",
            "Min Stars": "最少星星",
            "Language": "语言",
            "H@H Original": "H@H 原版",
            "H@H 800x": "H@H 800x",
            "H@H 1280x": "H@H 1280x", 
            "H@H 1920x": "H@H 1920x",
            "H@H 2560x": "H@H 2560x",
            "Original": "原版",
            "Resample": "重采样",
        },
        'zh_TW': {
            'domain': '域名',
            "ehevent": "觸發黎明事件",
            "hvevent": "提示HV遭遇戰",
            "hentaiverse": "你遇到了怪物！",
            "fight":"戰鬥",
            "cancel":"取消",
            "language": "語言",
            "artist": "畫師",
            "male": "男性",
            "female": "女性",
            "mixed": "混合",
            "other": "其他",
            "parody": "原作",
            "character": "角色",
            "group": "團隊",
            "cosplayer": "Coser",
            "reclass": "重新分類",
            "uploader": "上傳者",
            "Languages": "語言",
            "Artists": "畫師",
            "Characters": "角色",
            "Groups": "團隊",
            "Tags": "標籤",
            "Parodies": "原作",
            "Categories": "分類",
            "Category": "分類",
            "Min Stars": "最少星星",
            "Language": "語言",
            "H@H Original": "H@H 原版",
            "H@H 800x": "H@H 800x",
            "H@H 1280x": "H@H 1280x",
            "H@H 1920x": "H@H 1920x", 
            "H@H 2560x": "H@H 2560x",
            "Original": "原版",
            "Resample": "重採樣",
        },
        'en_US': {
            "domain": "Domain",
            "ehevent": "Trigger Dawn Event",
            "hvevent": "HV Encounter Alert",
            "hentaiverse": "You have encountered a monster!",
            "fight": "Fight",
            "cancel": "Cancel",
            "language": "Language",
            "artist": "Artist",
            "male": "Male",
            "female": "Female",
            "mixed": "Mixed",
            "other": "Other",
            "parody": "Parody",
            "character": "Character",
            "group": "Group",
            "cosplayer": "Cosplayer",
            "reclass": "Reclass",
            "uploader": "Uploader",
            "Languages": "Languages",
            "Artists": "Artists",
            "Characters": "Characters",
            "Groups": "Groups",
            "Tags": "Tags",
            "Parodies": "Parodies",
            "Categories": "Categories",
            "Category": "Category",
            "Min Stars": "Min Stars",
            "Language": "Language",
            "H@H Original": "H@H Original",
            "H@H 800x": "H@H 800x",
            "H@H 1280x": "H@H 1280x",
            "H@H 1920x": "H@H 1920x",
            "H@H 2560x": "H@H 2560x",
            "Original": "Original",
            "Resample": "Resample"
        },
    }
}
