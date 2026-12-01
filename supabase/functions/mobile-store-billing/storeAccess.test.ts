import { assertEquals, assertThrows } from 'jsr:@std/assert@1.0.19';
import { parseStoreProducts, storeAccess } from './storeAccess.ts';

const customer = 'd5320c0a-3fed-4ad5-8e1e-99a00bf612ea';
const purchase = {
  store: 'app_store',
  environment: 'production',
  original_customer_id: customer,
  customer_id: customer,
  ownership: 'purchased',
  status: 'owned',
  product_id: 'prod_pass',
  purchased_at: Date.UTC(2026, 10, 30),
};
const monthly = {
  ...purchase,
  store: 'play_store',
  product_id: 'prod_monthly',
  status: 'active',
  gives_access: true,
  current_period_ends_at: Date.UTC(2027, 0, 30),
};
const products = {
  'app_store:prod_pass': 'premium_quarterly',
  'play_store:prod_monthly': 'pro_monthly',
} as const;

Deno.test('store access combines separately paid Apple passes and Play subscriptions', () => {
  assertEquals(
    storeAccess({
      customer,
      environment: 'production',
      products,
      subscriptions: [monthly],
      purchases: [purchase],
    }),
    [
      {
        store: 'play_store',
        tier: 'pro',
        expires_at: '2027-01-30T00:00:00.000Z',
      },
      {
        store: 'app_store',
        tier: 'premium',
        expires_at: '2027-02-28T00:00:00.000Z',
      },
    ]
  );
});

Deno.test(
  'refunded, pending, transferred, unconfigured and sandbox purchases cannot grant production access',
  () => {
    assertEquals(
      storeAccess({
        customer,
        environment: 'production',
        products,
        subscriptions: [
          { ...monthly, pending_payment: true },
          {
            ...monthly,
            gives_access: false,
          },
        ],
        purchases: [
          { ...purchase, status: 'refunded' },
          { ...purchase, environment: 'sandbox' },
          { ...purchase, original_customer_id: 'another-account' },
          { ...purchase, product_id: 'some-other-product' },
        ],
      }),
      []
    );
  }
);

Deno.test('the iOS catalog can launch before the Android catalog is configured', () => {
  const apple = {
    'app_store:prod1': 'pro_monthly',
    'app_store:prod2': 'premium_monthly',
    'app_store:prod3': 'pro_quarterly',
    'app_store:prod4': 'premium_quarterly',
  } as const;
  assertEquals(parseStoreProducts(JSON.stringify(apple)), apple);
  assertThrows(() =>
    parseStoreProducts(JSON.stringify({ ...apple, 'play_store:prod5': 'pro_monthly' }))
  );
  assertThrows(() => parseStoreProducts('{}'));
});
