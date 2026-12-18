const fs = require("fs");
const path = require("path");

module.exports = {
  layout: "layouts/post.njk",
  eleventyComputed: {
    permalink: "{% if section == 'python' %}/posts/{{ page.fileSlug }}/{% else %}/{{ section }}/posts/{{ page.fileSlug }}/{% endif %}",
    // Set `updated: YYYY-MM-DD` in a post's front matter when its content
    // meaningfully changes. Git history is not used: bulk edits (front matter,
    // formatting) would otherwise mark every post as freshly updated.
    // A bare date parses as midnight UTC, which can fall before a same-day
    // publish time; an update that is not after publication is ignored so
    // modified dates never precede datePublished (templates fall back to it).
    lastModified: function (data) {
      if (!data.updated) return null;
      const updated = new Date(data.updated);
      if (isNaN(updated)) return null;
      const published = data.page && data.page.date ? new Date(data.page.date) : null;
      if (published && updated <= published) return null;
      return updated;
    },
    // Up to 3 posts sharing the most specific tags (rarer tags weigh more).
    relatedPosts: function (data) {
      const all = data.collections && data.collections.allPosts;
      if (!all || !Array.isArray(data.tags)) return [];
      const ownTags = data.tags.filter((t) => t !== "posts");
      return all
        .filter((p) => p.inputPath !== data.page.inputPath)
        .map((p) => {
          let score = 0;
          (p.data.tags || []).forEach((t) => {
            if (ownTags.includes(t)) {
              const count = (data.collections[t] || []).length || 1;
              score += 1 / count;
            }
          });
          return { post: p, score };
        })
        .filter((r) => r.score > 0)
        .sort((a, b) => b.score - a.score || b.post.date - a.post.date)
        .slice(0, 3)
        .map((r) => ({ url: r.post.url, title: r.post.data.title }));
    },
    previousPost: function (data) {
      var all = data.collections.allPosts;
      if (!all) return null;
      var idx = all.findIndex(function (p) { return p.inputPath === data.page.inputPath; });
      return idx >= 0 && idx < all.length - 1 ? { url: all[idx + 1].url, title: all[idx + 1].data.title } : null;
    },
    nextPost: function (data) {
      var all = data.collections.allPosts;
      if (!all) return null;
      var idx = all.findIndex(function (p) { return p.inputPath === data.page.inputPath; });
      return idx > 0 ? { url: all[idx - 1].url, title: all[idx - 1].data.title } : null;
    },
    autoExcerpt: function (data) {
      if (data.description) return data.description;
      if (!data.page || !data.page.inputPath) return null;
      try {
        const resolved = path.resolve(data.page.inputPath);
        const raw = fs.readFileSync(resolved, "utf-8");
        const fmEnd = raw.indexOf("---", 3);
        if (fmEnd === -1) return null;
        const content = raw.substring(fmEnd + 3).trim();
        const text = content
          .replace(/<[^>]+>/g, "")
          .replace(/^#{1,6}\s+/gm, "")
          .replace(/!\[.*?\]\(.*?\)(\{[^}]*\})?/g, "")
          .replace(/\{:?\s*[^}]*\}/g, "")
          .replace(/\[([^\]]+)\]\(.*?\)/g, "$1")
          .replace(/^>\s*/gm, "")
          .replace(/[*_`~]/g, "")
          .replace(/\n+/g, " ")
          .trim();
        if (text.length <= 160) return text;
        return text.substring(0, 160).replace(/\s+\S*$/, "") + "...";
      } catch (e) {
        return null;
      }
    },
  },
};
