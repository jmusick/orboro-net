/** Public path of a content row: posts live under /blog, pages under /pages. */
export function contentPath(pageType: string, slug: string): string {
  return pageType === "post" ? `/blog/${slug}` : `/pages/${slug}`;
}
