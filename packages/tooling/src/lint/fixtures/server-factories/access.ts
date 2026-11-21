// Public interface snapshot: e0f5078^:apps/server/src/modules/access/main.ts
export const Access = {
  /** Credential rotation is atomic and isolated to the returned admission scope. */
  create(input: AccessInput) {
    const { readPaths = ["/status/primary"], actionPath } = input;
    const settings = input;
    let credentials = settings.credentials;
    const origins = new Set(settings.origins);
    const paths = new Set(readPaths);

    function authenticated(request: Request) {
      const authorization = request.headers.get("authorization");
      const match = /^Bearer ([a-z0-9-]{1,32})\.([A-Za-z0-9_-]{32,128})$/.exec(
        // Stryker disable next-line StringLiteral: Any nonmatching absent-header fallback denies access; no static replacement provisions a credential.
        authorization ?? "",
      );
      if (!match) return false;
      const credential = credentials.find((item) => item.id === match[1]);
      if (!credential || !match[2]) return false;
      const digest = new Bun.CryptoHasher("sha256").update(match[2]).digest();
      return timingSafeEqual(digest, Buffer.from(credential.sha256, "hex"));
    }

    function admit(request: Request) {
      const headers = new Headers({ "cache-control": "no-store", vary: "Origin" });
      const status = admissionStatus({ request, headers });
      return { status, headers };
    }

    function admissionStatus(input: AdmissionInput): AdmissionStatus {
      const { request, headers } = input;
      const ingress = ingressStatus(request);
      if (ingress !== 200) return ingress;
      const origin = request.headers.get("origin");
      if (origin !== null && !origins.has(origin)) return 403;
      if (origin !== null) headers.set("access-control-allow-origin", origin);
      const url = new URL(request.url);
      const action = actionPath !== undefined && url.pathname === actionPath;
      if ((!paths.has(url.pathname) && !action) || url.search) return 404;
      const method = action ? "POST" : "GET";
      if (request.method === "OPTIONS") return preflight({ request, headers, origin, method });
      if (request.method !== method) return 405;
      return authenticated(request) ? 200 : 401;
    }

    function replaceCredentials(input: unknown) {
      credentials = Config.parseCredentials(input);
    }

    return {
      admit,
      replaceCredentials,
    };
  },
  listen(input: ListenInput) {
    return listen(input);
  },
};
