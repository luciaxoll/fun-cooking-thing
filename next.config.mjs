export default {
  distDir: process.env.KITCHEN_E2E === '1' ? '.next-e2e' : '.next',
  experimental: { serverActions: { bodySizeLimit: '6mb' } }
};
