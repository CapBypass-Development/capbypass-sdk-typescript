# CAPTCHA solver for Node.js and TypeScript - CapBypass SDK

[![npm version](https://badge.fury.io/js/@capbypass%2Fsdk.svg)](https://www.npmjs.com/package/@capbypass/sdk)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)

Node.js captcha solver for [Cloudflare Turnstile](https://capbypass.pro/turnstile-solver), [reCAPTCHA v3 and v3 Enterprise](https://capbypass.pro/recaptcha-solver), [AWS WAF](https://capbypass.pro/aws-waf-solver), [GeeTest](https://capbypass.pro/geetest-solver) and [CaptchaFox](https://capbypass.pro/captchafox-solver). Official SDK of the [CapBypass captcha solver API](https://capbypass.pro). It works with Playwright, Puppeteer and Selenium.

Works in both Node.js and browser environments.

## Features

- ✅ **Simple API**: One-line `solve()` method or advanced `createTask()`/`getTaskResult()` control
- 🔄 **Automatic Polling**: Built-in adaptive polling (first poll after 1 s, then every 1-3 s)
- 🛡️ **Robust Error Handling**: Typed errors for all API and network failures
- 🔁 **Smart Retry Logic**: Automatic retry on network/gateway errors
- 🎯 **Full TypeScript Support**: Complete type definitions for excellent IDE support
- 🌐 **Universal**: Works in Node.js and browser environments

## Installation

```bash
npm install @capbypass/sdk
```

## Quick Start

### TypeScript and ES modules

```typescript
import { CapBypassClient, TaskType } from '@capbypass/sdk';

const client = new CapBypassClient({ apiKey: 'your-api-key' });

const solution = await client.solve({
  type: TaskType.TURNSTILE_PROXYLESS,
  websiteURL: 'https://example.com/login',
  websiteKey: '0x4AAAAAAAxxxxxxxxxxxxxx',
}, 120);

console.log('Token:', solution.token);
```

### CommonJS

```javascript
const { CapBypassClient, TaskType } = require('@capbypass/sdk');

const client = new CapBypassClient({ apiKey: 'your-api-key' });

client.solve({
  type: TaskType.TURNSTILE_PROXYLESS,
  websiteURL: 'https://example.com/login',
  websiteKey: '0x4AAAAAAAxxxxxxxxxxxxxx',
}, 120).then(solution => {
  console.log('Token:', solution.token);
});
```

## API Reference

### Client Creation

```typescript
import { CapBypassClient } from '@capbypass/sdk';

// With API key parameter
const client = new CapBypassClient({ apiKey: 'your-api-key' });

// From CAPBYPASS_API_KEY environment variable
const client = new CapBypassClient();

// With custom base URL
const client = new CapBypassClient({
  apiKey: 'your-api-key',
  baseURL: 'https://custom-gateway.example.com'
});
```

### Simple API (Recommended)

**solve()** - One-step CAPTCHA solving:

```typescript
const solution = await client.solve(task, timeout);
```

- `task`: Task configuration (see Task Types below)
- `timeout`: Maximum wait time in seconds (default: 120)
- Returns: Promise<Solution>

`solve()` waits 1 s after creating the task before its first `getTaskResult` request, then waits 1, 1, 2 and 2 s between the next requests, and 3 s between requests from then on. These are waits between requests: the time a request itself takes comes on top. `timeout` is counted from the end of `createTask` and is not changed by the waiting schedule.

### Advanced API

For full control over task lifecycle:

```typescript
// Create task
const taskId = await client.createTask(task);

// Poll for result. getTaskResult does not wait by itself: wait 1 s after
// createTask, then 1 to 3 s between calls (not faster), until the task is
// ready or failed, and give up after your own deadline.
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const deadline = Date.now() + 120_000;
await sleep(1000);
while (true) {
  const result = await client.getTaskResult(taskId);
  if (result.status === 'ready') {
    console.log(result.solution);
    break;
  }
  if (result.status === 'failed') {
    throw new Error(result.errorDescription || 'Task failed');
  }
  if (Date.now() > deadline) {
    throw new Error('Task not ready in time');
  }
  await sleep(2000);
}

// Check balance
const balance = await client.getBalance();
```

## Task Types

### reCAPTCHA v3

```typescript
const solution = await client.solve({
  type: TaskType.RECAPTCHA_V3_PROXYLESS,
  websiteURL: 'https://example.com',
  websiteKey: '6LcR_okUAAAAAPYrPe-HK_0RULO1aZM15ENyM-Mf',
  pageAction: 'submit',
}, 120);
```

### AWS WAF Challenge

```typescript
const solution = await client.solve({
  type: TaskType.ANTI_AWS_WAF_PROXYLESS,
  websiteURL: 'https://example.com',
  awsChallengeJS: 'https://[...].awswaf.com/[...]/challenge.js',
}, 120);
```

### Cloudflare Turnstile

`websiteURL` and `websiteKey` are required. `action` (1 to 32 characters of `A-Z a-z 0-9 _ -`) and `cData` (1 to 255 characters of the same set) are optional and replace the page's `data-action` / `data-cdata`. The solution holds `token` (the `cf-turnstile-response` value) and `timing.solveMs`; Turnstile returns no `userAgent`.

```typescript
const solution = await client.solve({
  type: TaskType.TURNSTILE_PROXYLESS,
  websiteURL: 'https://example.com/login',
  websiteKey: '0x4AAAAAAAxxxxxxxxxxxxxx',
}, 120);
const token = solution.token;
```

With your own proxy (`TurnstileTask` requires one): a single `http(s)` URL in the `proxy` field, no `socks`:

```typescript
const solution = await client.solve({
  type: TaskType.TURNSTILE,
  websiteURL: 'https://example.com/login',
  websiteKey: '0x4AAAAAAAxxxxxxxxxxxxxx',
  action: 'login',
  cData: 'session-42',
  proxy: 'http://user:pass@host:port',
}, 120);
```

### With Proxy

Every task type with a proxy (the non-ProxyLess variants) takes it as one string in the `proxy` field. The SDK sends it unchanged; the API validates it when the task is created, before anything is billed. Supported protocols: `http`, `https`, `socks4`, `socks5` (`http` when omitted). Some task types accept `http(s)` proxies only, as their page says (Turnstile and Cloudflare, for example).

| Form | Pattern |
|------|---------|
| URL | `protocol://user:pass@host:port` |
| Colon | `host:port:user:pass` or `host:port` |
| Protocol + colon | `protocol:host:port:user:pass` or `protocol:host:port` |

Send only the proxy itself: no spaces or other text (a whole line copied from a proxy list is refused), a port from 1 to 65535, and percent-encode any `@`, `/`, `:`, `#` or `?` in the user or password of the URL form. The host must be public. A malformed proxy is refused with `ERROR_PROXY_FORMAT` (`ValidationError`) and an internal or reserved address with `ERROR_BLOCKED_TARGET` (`ValidationError`). See [Proxy Format](https://capbypass.pro/docs/api-reference#proxy-format) in the API reference.

```typescript
const solution = await client.solve({
  type: TaskType.RECAPTCHA_V3,
  websiteURL: 'https://example.com',
  websiteKey: 'site-key',
  pageAction: 'submit',
  proxy: 'http://username:password@proxy.example.com:8080',
}, 120);
```

## Error Handling

The SDK uses typed errors for precise error handling:

```typescript
import {
  AuthenticationError,
  InsufficientBalanceError,
  ValidationError,
  TimeoutError,
  SolverError,
  NetworkError,
  GatewayError,
} from '@capbypass/sdk';

try {
  const solution = await client.solve(task, 120);
} catch (error) {
  if (error instanceof AuthenticationError) {
    // Invalid API key
  } else if (error instanceof InsufficientBalanceError) {
    // No balance
  } else if (error instanceof ValidationError) {
    // Invalid task parameters
  } else if (error instanceof TimeoutError) {
    // Task took too long
  } else if (error instanceof SolverError) {
    // CAPTCHA could not be solved
  } else if (error instanceof NetworkError) {
    // Network/connection error
  } else if (error instanceof GatewayError) {
    // Gateway error (502/503/504)
  }
}
```

## Task Type Constants

```typescript
TaskType.ANTI_AWS_WAF                    // AntiAwsWafTask
TaskType.ANTI_AWS_WAF_PROXYLESS          // AntiAwsWafTaskProxyLess
TaskType.RECAPTCHA_V3                    // ReCaptchaV3Task
TaskType.RECAPTCHA_V3_PROXYLESS          // ReCaptchaV3TaskProxyLess
TaskType.RECAPTCHA_V3_ENTERPRISE         // ReCaptchaV3EnterpriseTask
TaskType.RECAPTCHA_V3_ENTERPRISE_PROXYLESS  // ReCaptchaV3EnterpriseTaskProxyLess
TaskType.TURNSTILE                       // TurnstileTask
TaskType.TURNSTILE_PROXYLESS             // TurnstileTaskProxyLess
TaskType.GEETEST                         // GeetestTask
TaskType.GEETEST_PROXYLESS               // GeetestTaskProxyLess
TaskType.CAPTCHA_FOX                     // CaptchaFoxTask
TaskType.CAPTCHA_FOX_PROXYLESS           // CaptchaFoxTaskProxyLess
```

## Documentation

- [TypeScript SDK guide](https://capbypass.pro/docs/sdks/typescript)
- [API reference](https://capbypass.pro/docs/api-reference)
- [Errors and retries](https://capbypass.pro/docs/errors)
- [Limits and queueing](https://capbypass.pro/docs/limits)
- [Move from 2Captcha](https://capbypass.pro/2captcha-alternatives#migrate)
- [Move from CapSolver](https://capbypass.pro/capsolver-alternatives#switch)

## Examples

Set `CAPBYPASS_API_KEY`, then run any file in [examples](examples/), for example `npx tsx examples/turnstile.ts`:
- [turnstile-playwright.ts](examples/turnstile-playwright.ts) - Turnstile solver with Playwright: find the sitekey, solve, submit the form
- [turnstile.ts](examples/turnstile.ts) - Turnstile solver, shortest version
- [recaptcha-v3.ts](examples/recaptcha-v3.ts) - reCAPTCHA v3 solver
- [aws-waf.ts](examples/aws-waf.ts) - AWS WAF solver

## Testing

```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

## Building

```bash
# Build the package
npm run build

# This generates:
# - dist/index.js (CommonJS)
# - dist/index.mjs (ES Module)
# - dist/index.d.ts (TypeScript declarations)
```

## License

MIT License - see [LICENSE](LICENSE) file for details.

## Links

- [Website](https://capbypass.pro)
- [Documentation](https://capbypass.pro/docs/sdks/typescript)
- [Dashboard / Sign up](https://capbypass.pro/signup)
- [Pricing](https://capbypass.pro/pricing)
- [npm Package](https://www.npmjs.com/package/@capbypass/sdk)
- [GitHub Repository](https://github.com/CapBypass-Development/capbypass-sdk-typescript)
- [Bug Reports](https://github.com/CapBypass-Development/capbypass-sdk-typescript/issues)
