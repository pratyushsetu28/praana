// Stub for Node.js built-ins and optional native deps not available in this environment
module.exports = new Proxy({}, {
  get: () => new Proxy(() => {}, {
    get: () => new Proxy(() => {}, { get: () => () => {} }),
    apply: () => Promise.resolve({}),
  }),
});
