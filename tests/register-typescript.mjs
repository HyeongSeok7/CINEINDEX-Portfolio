import { registerHooks } from "node:module";

// Match Next.js' extensionless relative TS imports in Node's test workers.
registerHooks({ resolve(specifier, context, nextResolve) {
  try { return nextResolve(specifier, context); }
  catch (error) {
    if (specifier.startsWith(".") && !/\.[a-z0-9]+$/i.test(specifier)) return nextResolve(specifier + ".ts", context);
    throw error;
  }
} });
