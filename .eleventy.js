module.exports = function (eleventyConfig) {
  eleventyConfig.addLayoutAlias("lesson", "base.njk");

  eleventyConfig.addPassthroughCopy({ styles: "styles" });
  eleventyConfig.addPassthroughCopy({ scripts: "scripts" });
  eleventyConfig.addPassthroughCopy({ images: "images" });
  eleventyConfig.addPassthroughCopy({ media: "media" });
  eleventyConfig.addPassthroughCopy({ "manifest.json": "manifest.json" });
  eleventyConfig.addPassthroughCopy({ "service-worker.js": "service-worker.js" });

  eleventyConfig.addFilter("startsWith", (value, prefix) => {
    if (typeof value !== "string" || typeof prefix !== "string") {
      return false;
    }
    return value.startsWith(prefix);
  });

  eleventyConfig.addFilter("year", (value) => {
    let source = value;
    if (!source || source === "now") {
      source = new Date();
    }
    const date = source instanceof Date ? source : new Date(source);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    return date.getFullYear();
  });

  eleventyConfig.addCollection("days", (collectionApi) => {
    return collectionApi
      .getFilteredByGlob("./content/[0-9][0-9].md")
      .sort((a, b) => Number(a.fileSlug) - Number(b.fileSlug));
  });

  eleventyConfig.setDataDeepMerge(true);

  return {
    dir: {
      input: "content",
      includes: "../layouts",
      output: "_site",
    },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
};
