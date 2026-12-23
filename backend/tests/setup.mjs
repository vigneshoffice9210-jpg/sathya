// Lets plain Node import the backend modules, which use extensionless imports ("./db") like the Next.js bundler.
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/^\.{1,2}\//.test(specifier) && !/\.[cm]?js$|\.json$/.test(specifier)) {
      try {
        return nextResolve(`${specifier}.js`, context);
      } catch {}
    }
    return nextResolve(specifier, context);
  },
});
