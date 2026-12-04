/**
 * The OpenAPI document is only useful if it keeps up with the routers, so this
 * suite derives the real endpoint list from the Express sources and fails when
 * one is missing from docs/openapi.yaml (issue #32).
 */

const fs = require('fs');
const path = require('path');
const YAML = require('yaml');

const app = require('../index');

const DOC = path.join(__dirname, '..', '..', 'docs', 'openapi.yaml');
const ROUTES = path.join(__dirname, '..', 'routes');
const INDEX = path.join(__dirname, '..', 'index.js');

function declaredEndpoints() {
  const index = fs.readFileSync(INDEX, 'utf8');
  const prefixes = new Map();
  for (const match of index.matchAll(/app\.use\('([^']+)',\s*(\w+)\)/g)) {
    prefixes.set(match[2], match[1]);
  }
  const routerFiles = { intentRoutes: 'intents.js', swarmRoutes: 'swarm.js', agentRoutes: 'agent.js' };
  const endpoints = [];

  for (const [variable, prefix] of prefixes) {
    const file = routerFiles[variable];
    if (!file) continue;
    const source = fs.readFileSync(path.join(ROUTES, file), 'utf8');
    for (const match of source.matchAll(/router\.(get|post|put|patch|delete)\('([^']+)'/g)) {
      endpoints.push({
        method: match[1],
        path: prefix + match[2].replace(/:(\w+)/g, '{$1}')
      });
    }
  }
  for (const match of index.matchAll(/app\.(get|post)\('([^']+)'/g)) {
    endpoints.push({ method: match[1], path: match[2] });
  }
  return endpoints;
}

describe('OpenAPI document (#32)', () => {
  const spec = YAML.parse(fs.readFileSync(DOC, 'utf8'));

  it('is an OpenAPI 3.0 document with a title and version', () => {
    expect(spec.openapi).toMatch(/^3\.0\./);
    expect(spec.info.title).toBeTruthy();
    expect(spec.info.version).toBeTruthy();
  });

  it('documents every endpoint the Express app registers', () => {
    const endpoints = declaredEndpoints();
    expect(endpoints.length).toBeGreaterThanOrEqual(13);

    const missing = endpoints.filter(
      ({ method, path: endpoint }) => !spec.paths[endpoint] || !spec.paths[endpoint][method]
    );
    expect(missing).toEqual([]);
  });

  it('has no documented path the app does not serve', () => {
    const served = new Set(declaredEndpoints().map(({ path: endpoint }) => endpoint));
    const extra = Object.keys(spec.paths).filter((endpoint) => !served.has(endpoint));
    expect(extra).toEqual([]);
  });

  it('gives every intent, swarm and agent operation a description and responses', () => {
    const problems = [];
    for (const [endpoint, item] of Object.entries(spec.paths)) {
      for (const [method, operation] of Object.entries(item)) {
        const label = `${method.toUpperCase()} ${endpoint}`;
        if (!operation.summary) problems.push(`${label}: no summary`);
        if (Object.keys(operation.responses || {}).length === 0) problems.push(`${label}: no responses`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('reuses the shared Error schema for failure responses', () => {
    expect(spec.components.schemas.Error).toBeTruthy();
    const withError = JSON.stringify(spec.paths).match(/#\/components\/responses\/(BadRequest|NotFound|ServerError)/g) || [];
    expect(withError.length).toBeGreaterThan(0);
  });

  it('is served as JSON at /api/docs', async () => {
    const server = app.listen(0);
    try {
      await new Promise((resolve) => server.once('listening', resolve));
      const { port } = server.address();
      const res = await fetch(`http://127.0.0.1:${port}/api/docs`);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.openapi).toMatch(/^3\.0\./);
      expect(Object.keys(body.paths)).toContain('/api/intents/create');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
