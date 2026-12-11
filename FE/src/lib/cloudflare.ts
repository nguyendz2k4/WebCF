import { getCloudflareContext } from '@opennextjs/cloudflare';

export function bindings() {
  return getCloudflareContext().env;
}
