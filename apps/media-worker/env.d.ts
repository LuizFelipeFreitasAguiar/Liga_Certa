/** Secrets are not declared in wrangler.toml — augment generated Env. */
interface Env {
  UPLOAD_TOKEN?: string;
}
