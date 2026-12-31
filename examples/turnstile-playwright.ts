// Turnstile solver with Playwright: find the sitekey, solve, submit the form.
//
// Setup: npm install playwright && npx playwright install chromium
// Usage: CAPBYPASS_API_KEY=... npx tsx examples/turnstile-playwright.ts https://your-site.com/login
import { CapBypassClient, TaskType } from '@capbypass/sdk';
import { chromium } from 'playwright';

async function main(url: string) {
  const client = new CapBypassClient();
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage();
    await page.goto(url);

    const websiteKey = await page.locator('[data-sitekey]').first().getAttribute('data-sitekey');
    if (!websiteKey) throw new Error('No Turnstile sitekey on this page');

    const solution = await client.solve({
      type: TaskType.TURNSTILE_PROXYLESS,
      websiteURL: url,
      websiteKey,
    }, 120);

    // Fill the hidden field the widget would have filled.
    await page
      .locator('[name="cf-turnstile-response"]')
      .first()
      .evaluate((field, token) => { (field as HTMLInputElement).value = token; }, solution.token as string);
    await page.click('button[type=submit]');
    await page.waitForLoadState();
    console.log(`Now on ${page.url()}`);
  } finally {
    await browser.close();
  }
}

const url = process.argv[2];
if (!url) {
  console.error('Usage: npx tsx examples/turnstile-playwright.ts <url>');
  process.exit(1);
}
main(url).catch((error) => {
  console.error(error);
  process.exit(1);
});
