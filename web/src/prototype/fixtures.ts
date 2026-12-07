import type { Finding, Workspace, Scenario } from './types'

const guide = `# Retrieve a widget

Use the Widgets API to read inventory records from your application. This guide walks through a single lookup and the response you can expect.

> Demo documentation · FastAPI · OpenAPI 3.1
>
> The examples and responses in this workspace are authored prototype fixtures.

## Before you begin

The controlled demo includes one inventory record: **widget 42**, a brass desk lamp. Authentication is not required in this local fixture.

| Field | Value | Description |
| --- | --- | --- |
| \`id\` | \`42\` | Stable widget identifier |
| \`name\` | \`Desk lamp\` | Display name |
| \`in_stock\` | \`true\` | Current availability |

## Fetch one widget

Send a GET request with the widget ID. The response contains the inventory record.

\`\`\`http
GET /v1/widget/42
\`\`\`

### Expected response

\`\`\`json
{
  "id": 42,
  "name": "Desk lamp",
  "in_stock": true
}
\`\`\`

## Read an existing record

Use this example to retrieve the same record from another integration.

\`\`\`http
POST /v1/widgets/42
\`\`\`

Both examples should return **200 OK** with \`id: 42\`. For the contract, open [openapi.json](openapi.json). Read the [project overview](../README.md) for the demo's boundaries.

## Error handling

A missing widget returns \`404\`. Check the request path before retrying. This demo does not support writes, authentication or arbitrary network targets.
`

const examples = [
  { id: 'endpoint', rule: 'DD001', title: 'Endpoint not in contract', detail: 'The guide uses a singular path. The fixture contract declares the plural /widgets resource.', before: 'GET /v1/widget/42', after: 'GET /v1/widgets/42', contract: 'GET /v1/widgets/{widget_id}' },
  { id: 'method', rule: 'DD002', title: 'HTTP method mismatch', detail: 'This read example uses POST, but the fixture contract only allows GET. POST will not be executed.', before: 'POST /v1/widgets/42', after: 'GET /v1/widgets/42', contract: 'GET /v1/widgets/{widget_id}' },
] as const

export const authoredFindings: Finding[] = examples.map((item) => ({ ...item, file: 'docs/quickstart.md', line: guide.split('\n').indexOf(item.before) + 1 }))

export function fixture(scenario: Scenario, name = 'widget-api'): Workspace {
  const content = scenario === 'clean' ? authoredFindings.reduce((text, finding) => text.replace(finding.before, finding.after), guide) : guide
  return {
    name, scenario, findings: scenario === 'drifted' ? structuredClone(authoredFindings) : [],
    files: [
      { path: 'README.md', kind: 'markdown', content: '# Widget API\n\nA developer-controlled FastAPI demo for evaluating documentation drift.\n\n## Start with the guide\n\nRead [Retrieve a widget](docs/quickstart.md) to inspect the examples, compare them with the contract and walk through a documentation-only repair.\n\n## Prototype boundaries\n\n- All repository contents are bundled mock data.\n- No repository is cloned or modified.\n- Execution, independent verification and CI are simulated.\n- Only the service health check reaches the real backend.\n\nChanges live in this browser session and are discarded when you reload.\n' },
      { path: 'docs/quickstart.md', kind: 'markdown', content: scenario === 'empty' ? '# Integration notes\n\nThis fixture contains prose but no supported fenced HTTP examples.\n\n## Coverage\n\nNo examples were checked. This is **not** a verified document. Try the drifted demo to walk through the workflow.\n' : content },
      { path: 'docs/openapi.json', kind: 'json', content: JSON.stringify({ openapi: '3.1.0', info: { title: 'Widget API — mock fixture', version: '1.0.0' }, paths: { '/v1/widgets/{widget_id}': { get: { summary: 'Retrieve a widget', parameters: [{ name: 'widget_id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { '200': { description: 'Widget found' }, '404': { description: 'Widget not found' } } } } } }, null, 2) },
    ],
  }
}
