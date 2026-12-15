/**
 * Test metrics are shared with the objective-tests function, so a test graded
 * on the server stores the same analytics as one graded in the browser.
 */
export * from '../../supabase/functions/_shared/objective-scoring/testMetrics';
export { default } from '../../supabase/functions/_shared/objective-scoring/testMetrics';
