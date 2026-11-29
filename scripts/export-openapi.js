/**
 * Writes docs/hekaya-bismak-openapi.json from the real controllers and DTOs:
 *   npm run docs:openapi        (it builds first, so the Swagger compiler plugin reads every DTO)
 * Needs NO database and NO Redis: Nest starts in "preview" mode (routes are scanned, nothing is connected).
 * The .env file must exist only because the config validation runs when the app module is loaded.
 */
require('dotenv/config');
require('reflect-metadata');
const { NestFactory } = require('@nestjs/core');
const { mkdirSync, writeFileSync } = require('fs');
const { join } = require('path');

async function main() {
  const { AppModule } = require('../dist/app.module');
  const { buildOpenApiDocument } = require('../dist/common/swagger/swagger.setup');
  const app = await NestFactory.create(AppModule, { preview: true, abortOnError: false, logger: false });
  const doc = buildOpenApiDocument(app);
  const dir = join(process.cwd(), 'docs');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'hekaya-bismak-openapi.json');
  writeFileSync(file, JSON.stringify(doc, null, 2) + '\n');
  const ops = Object.values(doc.paths).reduce((n, p) => n + Object.keys(p).length, 0);
  console.log(`OpenAPI written: ${file}  (${Object.keys(doc.paths).length} paths, ${ops} operations)`);
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
