/**
 * What error reports may contain. Sentry 11 collects everything that is left
 * out here (cookies, request and response bodies, the visitor's IP and user
 * details), so every category is set on purpose. Learner essays, payment
 * fields and session tokens pass through requests and must stay out.
 */
const PERSONAL_KEYS = ['forwarded', '-ip', 'remote-', 'via', '-user'];

export const sentryDataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: {
    request: { deny: PERSONAL_KEYS },
    response: { deny: PERSONAL_KEYS },
  },
  httpBodies: [],
  urlQueryParams: { deny: PERSONAL_KEYS },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  graphQL: { document: false, variables: false },
};
