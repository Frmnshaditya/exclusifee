import { onRequest } from '../functions/api/[[path]]';

interface AssetsFetcher {
  fetch(input: Request | string): Promise<Response>;
}

interface WorkerEnv {
  ASSETS?: AssetsFetcher;
  GOOGLE_APPS_SCRIPT_URL?: string;
  APPS_SCRIPT_SECRET?: string;
  CHECKIN_STAFF_PASSCODE?: string;
  SESSION_SECRET?: string;
  EVENT_ID?: string;
  APP_URL?: string;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return onRequest({ request, env });
    }
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not Found', { status: 404 });
  },
};
