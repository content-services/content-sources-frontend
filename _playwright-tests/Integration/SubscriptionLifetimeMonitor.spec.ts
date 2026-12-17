/**
 * Subscription Lifetime Monitor
 *
 * Checks remaining subscription lifetime for Playwright test accounts via
 * Subscription Inventory (`/api/rhsm/v2/products`).
 *
 * - Warns when any subscription has fewer than 30 days remaining
 * - Fails at the end when any subscription has fewer than 7 days remaining,
 *   or when expected subscription data is missing or unreadable
 *
 * Intended to run weekly using the friday-subscription-monitor workflow.
 * Excluded from normal integration runs unless SUBSCRIPTION_LIFETIME_MONITOR is
 * exactly "true" (other values, including "false", are ignored).
 */

import { test, expect, request, type APIRequestContext } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { getStoredToken } from 'test-utils';

const WARN_DAYS = 30;
const FAIL_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const WARNINGS_FILE = path.join(process.cwd(), 'subscription-lifetime-warnings.json');

const INACTIVE_SUBSCRIPTION_STATUSES = new Set([
  'expired',
  'inactive',
  'historical',
  'canceled',
  'cancelled',
]);

type MonitorAccount = {
  key: string;
  tokenEnvVar: string;
};

/** Distinct orgs expected to have active subscriptions (excludes no_subs). */
const MONITOR_ACCOUNTS: MonitorAccount[] = [
  { key: 'admin', tokenEnvVar: 'ADMIN_TOKEN' },
  { key: 'layered_repo', tokenEnvVar: 'LAYERED_REPO_TOKEN' },
  { key: 'rhel_only', tokenEnvVar: 'RHEL_ONLY_TOKEN' },
  { key: 'stable_sam', tokenEnvVar: 'STABLE_SAM_TOKEN' },
  { key: 'eus_repo', tokenEnvVar: 'EUS_REPO_TOKEN' },
];

type ProductSummary = {
  sku: string;
  name?: string;
};

type ProductSubscription = {
  number?: string;
  endDate?: string;
  startDate?: string;
  status?: string;
};

type ProductDetail = {
  sku: string;
  name?: string;
  subscriptions?: ProductSubscription[];
};

type CriticalFinding = {
  account: string;
  message: string;
};

const resolveAccountToken = (tokenEnvVar: string): string | null => {
  const fromEnv = process.env[tokenEnvVar];
  if (fromEnv) {
    return fromEnv;
  }

  return getStoredToken(`${tokenEnvVar}.json`);
};

const daysRemainingUntil = (endDate: string, now: Date): number | null => {
  const end = new Date(endDate);
  if (Number.isNaN(end.getTime())) {
    return null;
  }
  return Math.floor((end.getTime() - now.getTime()) / MS_PER_DAY);
};

const isInactiveSubscription = (subscription: ProductSubscription): boolean => {
  if (!subscription.status) {
    return false;
  }
  return INACTIVE_SUBSCRIPTION_STATUSES.has(subscription.status.toLowerCase());
};

const recordWarning = (message: string, warnings: string[]) => {
  warnings.push(message);
  console.warn(message);
  if (process.env.CI) {
    console.log(`::warning::${message}`);
  }
};

const writeWarningsFile = (warnings: string[]) => {
  if (warnings.length === 0) {
    fs.rmSync(WARNINGS_FILE, { force: true });
    return;
  }
  fs.writeFileSync(WARNINGS_FILE, JSON.stringify(warnings, null, 2));
};

const createAccountRequestContext = async (token: string): Promise<APIRequestContext> =>
  request.newContext({
    baseURL: process.env.BASE_URL,
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: {
      Authorization: token,
      Accept: 'application/json',
    },
    ...(process.env.PROXY
      ? {
          proxy: {
            server: process.env.PROXY,
          },
        }
      : {}),
  });

const fetchActiveProducts = async (api: APIRequestContext): Promise<ProductSummary[]> => {
  const response = await api.get('/api/rhsm/v2/products?status=active');
  if (!response.ok()) {
    throw new Error(`Failed to list active products: HTTP ${response.status()}`);
  }
  const payload = (await response.json()) as { body?: ProductSummary[] };
  if (!payload.body) {
    throw new Error('Active products response omitted body');
  }
  return payload.body;
};

const fetchProductDetail = async (api: APIRequestContext, sku: string): Promise<ProductDetail> => {
  const response = await api.get(`/api/rhsm/v2/products/${encodeURIComponent(sku)}`);
  if (!response.ok()) {
    throw new Error(`Failed to fetch product detail for SKU ${sku}: HTTP ${response.status()}`);
  }
  const payload = (await response.json()) as { body?: ProductDetail };
  if (!payload.body) {
    throw new Error(`Product detail for SKU ${sku} omitted body`);
  }
  return payload.body;
};

const checkAccountSubscriptions = async (
  account: MonitorAccount,
  token: string,
  now: Date,
  criticalFindings: CriticalFinding[],
  warnings: string[],
) => {
  const api = await createAccountRequestContext(token);

  try {
    const products = await fetchActiveProducts(api);

    if (products.length === 0) {
      criticalFindings.push({
        account: account.key,
        message: 'no active subscriptions in Subscription Inventory',
      });
      return;
    }

    for (const product of products) {
      const detail = await fetchProductDetail(api, product.sku);
      const productLabel = detail.name ?? product.name ?? product.sku;
      const subscriptions = detail.subscriptions ?? [];

      if (subscriptions.length === 0) {
        criticalFindings.push({
          account: account.key,
          message: `SKU ${product.sku} (${productLabel}) has no subscription records`,
        });
        continue;
      }

      const checkableSubscriptions = subscriptions.filter((subscription) => {
        if (isInactiveSubscription(subscription)) {
          return false;
        }
        if (!subscription.endDate) {
          return true;
        }
        const daysRemaining = daysRemainingUntil(subscription.endDate, now);
        // Skip historical rows that already ended; keep invalid dates for critical findings.
        return daysRemaining === null || daysRemaining >= 0;
      });

      if (checkableSubscriptions.length === 0) {
        criticalFindings.push({
          account: account.key,
          message: `SKU ${product.sku} (${productLabel}) has no active/current subscription records`,
        });
        continue;
      }

      for (const subscription of checkableSubscriptions) {
        const subscriptionNumber = subscription.number ?? 'unknown';

        if (!subscription.endDate) {
          criticalFindings.push({
            account: account.key,
            message: `SKU ${product.sku} (#${subscriptionNumber}) has no endDate`,
          });
          continue;
        }

        const daysRemaining = daysRemainingUntil(subscription.endDate, now);
        if (daysRemaining === null) {
          criticalFindings.push({
            account: account.key,
            message: `SKU ${product.sku} (#${subscriptionNumber}) has invalid endDate "${subscription.endDate}"`,
          });
          continue;
        }

        if (daysRemaining < WARN_DAYS) {
          recordWarning(
            `Account "${account.key}" subscription for ${productLabel} (SKU ${product.sku}, #${subscriptionNumber}) expires in ${daysRemaining} day(s) on ${subscription.endDate}`,
            warnings,
          );
        }

        if (daysRemaining < FAIL_DAYS) {
          criticalFindings.push({
            account: account.key,
            message: `SKU ${product.sku} (#${subscriptionNumber}) expires in ${daysRemaining} day(s) on ${subscription.endDate}`,
          });
        }
      }
    }
  } finally {
    await api.dispose();
  }
};

test.describe('Subscription lifetime monitor', { tag: '@subscription-lifetime' }, () => {
  test('warns under 30 days and fails under 7 days for test account subscriptions', async () => {
    test.skip(!process.env.INTEGRATION, 'Requires INTEGRATION=true');

    const now = new Date();
    const criticalFindings: CriticalFinding[] = [];
    const warnings: string[] = [];

    const accountsWithTokens: Array<MonitorAccount & { token: string }> = [];
    for (const account of MONITOR_ACCOUNTS) {
      const token = resolveAccountToken(account.tokenEnvVar);
      if (!token) {
        criticalFindings.push({
          account: account.key,
          message: `missing auth token (${account.tokenEnvVar} / .auth/${account.tokenEnvVar}.json)`,
        });
        continue;
      }
      accountsWithTokens.push({ ...account, token });
    }

    for (const account of accountsWithTokens) {
      await test.step(`Check subscriptions for ${account.key}`, async () => {
        try {
          await checkAccountSubscriptions(account, account.token, now, criticalFindings, warnings);
        } catch (error) {
          const details = error instanceof Error ? error.message : String(error);
          criticalFindings.push({
            account: account.key,
            message: `failed while checking subscriptions: ${details}`,
          });
        }
      });
    }

    writeWarningsFile(warnings);

    expect(
      criticalFindings,
      criticalFindings.length > 0
        ? `Subscription lifetime monitor found problems:\n` +
            criticalFindings.map((f) => `- ${f.account}: ${f.message}`).join('\n')
        : undefined,
    ).toEqual([]);
  });
});
