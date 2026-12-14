interface DetailLink {
  path: string;
  returnTo?: string | undefined;
  region?: string | undefined;
}

export const links = {
  home(input: { returnTo?: string | undefined }) {
    const { returnTo } = input;
    if (!returnTo?.startsWith("/") || returnTo.startsWith("//") || returnTo.length > 256)
      return "/";
    try {
      const url = new URL(returnTo, "https://homescreen.invalid");
      return url.origin === "https://homescreen.invalid" && url.pathname === "/" && !url.hash
        ? url.pathname + url.search
        : "/";
    } catch {
      return "/";
    }
  },
  detail(input: DetailLink) {
    const { path, returnTo, region } = input;
    const params = new URLSearchParams();
    const home = links.home({ returnTo });
    if (home !== "/") params.set("returnTo", home);
    if (region) params.set("region", region);
    const query = params.toString();
    return query ? `${path}?${query}` : path;
  },
};
