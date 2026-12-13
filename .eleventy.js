const { DateTime } = require("luxon");
const markdownIt = require("markdown-it");
const markdownItAnchor = require("markdown-it-anchor");
const markdownItAttrs = require("markdown-it-attrs");
const pluginRss = require("@11ty/eleventy-plugin-rss");
const Prism = require("prismjs");

// Load additional Prism languages
require("prismjs/components/prism-python");
require("prismjs/components/prism-bash");
require("prismjs/components/prism-yaml");
require("prismjs/components/prism-json");
require("prismjs/components/prism-ruby");
require("prismjs/components/prism-css");
require("prismjs/components/prism-markup");

module.exports = function (eleventyConfig) {
  // --- Plugins ---
  eleventyConfig.addPlugin(pluginRss);

  // --- Passthrough copy ---
  eleventyConfig.addPassthroughCopy({ "assets": "assets" });
  eleventyConfig.addPassthroughCopy({ "src/css": "css" });
  eleventyConfig.addPassthroughCopy({ "src/js": "js" });

  // --- Markdown config ---
  function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  const mdOptions = {
    html: true,
    breaks: false,
    linkify: true,
    typographer: true,
    highlight: function (str, lang) {
      if (lang && Prism.languages[lang]) {
        try {
          return '<pre class="language-' + lang + '"><code class="language-' + lang + '">' + Prism.highlight(str, Prism.languages[lang], lang) + '</code></pre>';
        } catch (_) {}
      }
      return '<pre class="language-text"><code class="language-text">' + escapeHtml(str) + '</code></pre>';
    },
  };

  const mdLib = markdownIt(mdOptions)
    .use(markdownItAnchor, {
      permalink: markdownItAnchor.permalink.headerLink(),
      level: [2, 3],
      slugify: (s) =>
        s
          .trim()
          .toLowerCase()
          .replace(/\s+/g, "-")
          .replace(/[^\w-]/g, "")
          .replace(/-+/g, "-"),
    })
    .use(markdownItAttrs);

  eleventyConfig.setLibrary("md", mdLib);

  // --- Custom transform: hoist .prompt-* classes from <p> to parent <blockquote> ---
  eleventyConfig.addTransform("hoistBlockquoteClasses", function (content) {
    if (!this.page.outputPath || !this.page.outputPath.endsWith(".html")) {
      return content;
    }
    return content.replace(
      /<blockquote>\s*<p class="(prompt-(?:info|tip|warning|danger))">/g,
      '<blockquote class="$1"><p>'
    );
  });

  // --- Collections ---
  function postInSection(post, section) {
    if (post.data.section === section) return true;
    if (Array.isArray(post.data.sections) && post.data.sections.includes(section)) return true;
    return false;
  }

  eleventyConfig.addCollection("sectionPython", function (collectionApi) {
    return collectionApi
      .getFilteredByGlob("src/posts/*.md")
      .filter((post) => postInSection(post, "python"))
      .sort((a, b) => b.date - a.date);
  });

  eleventyConfig.addCollection("sectionAi", function (collectionApi) {
    return collectionApi
      .getFilteredByGlob("src/posts/*.md")
      .filter((post) => postInSection(post, "ai"))
      .sort((a, b) => b.date - a.date);
  });

  eleventyConfig.addCollection("sectionPersonal", function (collectionApi) {
    return collectionApi
      .getFilteredByGlob("src/posts/*.md")
      .filter((post) => postInSection(post, "personal"))
      .sort((a, b) => b.date - a.date);
  });

  eleventyConfig.addCollection("allPosts", function (collectionApi) {
    return collectionApi
      .getFilteredByGlob("src/posts/*.md")
      .sort((a, b) => b.date - a.date);
  });

  eleventyConfig.addCollection("tagList", function (collectionApi) {
    const tagSet = new Set();
    collectionApi.getAll().forEach((item) => {
      if (item.data.tags) {
        item.data.tags.forEach((tag) => {
          if (tag !== "posts") tagSet.add(tag);
        });
      }
    });
    return [...tagSet].sort();
  });

  eleventyConfig.addCollection("categoryMap", function (collectionApi) {
    const catMap = {};
    collectionApi.getFilteredByGlob("src/posts/*.md").forEach((post) => {
      if (post.data.categories) {
        post.data.categories.forEach((cat) => {
          if (!catMap[cat]) catMap[cat] = [];
          catMap[cat].push(post);
        });
      }
    });
    Object.keys(catMap).forEach((cat) => {
      catMap[cat].sort((a, b) => b.date - a.date);
    });
    return catMap;
  });

  eleventyConfig.addCollection("categoryList", function (collectionApi) {
    const catSet = new Set();
    collectionApi.getFilteredByGlob("src/posts/*.md").forEach((post) => {
      if (post.data.categories) {
        post.data.categories.forEach((cat) => catSet.add(cat));
      }
    });
    return [...catSet].sort();
  });

  // --- Filters ---
  eleventyConfig.addFilter("readableDate", (dateObj) => {
    return DateTime.fromJSDate(dateObj, { zone: "Asia/Kolkata" }).toFormat("LLL dd, yyyy");
  });

  eleventyConfig.addFilter("isoDate", (dateObj) => {
    return DateTime.fromJSDate(dateObj, { zone: "Asia/Kolkata" }).toISO();
  });

  eleventyConfig.addFilter("excerpt", (content) => {
    if (!content) return "";
    const text = content.replace(/<[^>]+>/g, "");
    if (text.length <= 160) return text;
    return text.substring(0, 160).replace(/\s+\S*$/, "") + "...";
  });

  eleventyConfig.addFilter("readingTime", (content) => {
    if (!content) return "1 min read";
    const text = content.replace(/<[^>]+>/g, "");
    const words = text.split(/\s+/).length;
    const minutes = Math.ceil(words / 200);
    return minutes + " min read";
  });

  eleventyConfig.addFilter("domainName", (url) => {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch (_) {
      return url || "";
    }
  });

  eleventyConfig.addFilter("head", (array, n) => {
    if (!Array.isArray(array)) return [];
    return n < 0 ? array.slice(n) : array.slice(0, n);
  });

  eleventyConfig.addFilter("groupByYear", (posts) => {
    const groups = {};
    posts.forEach((post) => {
      const year = post.date.getFullYear();
      if (!groups[year]) groups[year] = [];
      groups[year].push(post);
    });
    return Object.keys(groups)
      .sort((a, b) => b - a)
      .map((year) => ({ year, posts: groups[year] }));
  });

  eleventyConfig.addFilter("slugify", (str) => {
    return str
      .toLowerCase()
      .trim()
      .replace(/\s+/g, "-")
      .replace(/[^\w-]/g, "")
      .replace(/-+/g, "-");
  });

  eleventyConfig.addFilter("sortTalksByLatest", (talks) => {
    return [...talks].sort((a, b) => {
      const latestDate = (talk) =>
        Math.max(...talk.conferences.map((c) => new Date(c.month).getTime()));
      return latestDate(b) - latestDate(a);
    });
  });

  eleventyConfig.addFilter("size", (arr) => {
    if (!arr) return 0;
    return arr.length || 0;
  });

  eleventyConfig.addFilter("postSections", (post) => {
    const sections = [post.data.section];
    if (Array.isArray(post.data.sections)) {
      sections.push(...post.data.sections);
    }
    return sections;
  });

  // Shallow-merge objects; used to build JSON-LD conditionally in templates.
  eleventyConfig.addFilter("merge", (obj, ...others) => Object.assign({}, obj, ...others));

  // Newest date in a collection, counting a post's `updated` date
  // (data.lastModified) as well as its publish date. The RSS plugin's
  // getNewestCollectionItemDate reads only item.date, so a feed's <updated>
  // would not move when an existing post is updated.
  eleventyConfig.addFilter("newestContentDate", (items) => {
    const times = (items || []).map((item) =>
      new Date((item.data && item.data.lastModified) || item.date).getTime()
    );
    return times.length ? new Date(Math.max(...times)) : undefined;
  });

  // Serialize structured data for a <script type="application/ld+json"> block.
  // JSON.stringify keeps values unescaped (no &quot; / &amp; entities) and
  // escaping "<" prevents a value from closing the script element early.
  eleventyConfig.addFilter("jsonld", (obj) =>
    JSON.stringify(obj, null, 2).replace(/</g, "\\u003c")
  );

  // Note: eleventyComputed (autoExcerpt, lastModified, relatedPosts) is in src/posts/posts.11tydata.js

  // --- Config ---
  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      data: "_data",
    },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
    templateFormats: ["md", "njk", "html"],
  };
};
