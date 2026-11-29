import { INestApplication } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import { DocumentBuilder, OpenAPIObject, SwaggerCustomOptions, SwaggerModule } from '@nestjs/swagger';
import { IS_PUBLIC } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { ErrorResponseDto, PaginationMetaDto } from './api-models';

/** Tag order = the order of the groups in Swagger UI (also the order of the folders in the Postman collection). */
export const SWAGGER_TAGS: [string, string][] = [
  ['Auth', 'Sign-up, login, rotating refresh tokens, device list, password reset. — التسجيل وتسجيل الدخول والجلسات واستعادة كلمة المرور'],
  ['Users', 'The signed-in user profile. — الملف الشخصي'],
  ['Children', 'Child profiles (birth year only, explicit parental consent, soft delete). — ملفات الأطفال'],
  ['Catalog', 'PUBLIC catalogue read by the "make my story" form: categories, interests, narrators, music, plans, templates. — الكتالوج العام'],
  ['Story requests', 'The "make my story" form (services 97–99) and its state machine. — طلبات القصص'],
  ['Credits', 'Story credits balance. — رصيد القصص'],
  ['Orders', 'Cart, pay and cancel orders (single story, subscription, print card, gift, school package). — الطلبات والدفع'],
  ['Shipping addresses', 'Addresses used by printed cards. — عناوين الشحن'],
  ['Payments', 'Payment gateway webhook (HMAC-signed). — ويب هوك الدفع'],
  ['Stories (library)', 'Library, streaming, rating, share links and listening analytics (service 101). — مكتبة القصص'],
  ['Subscriptions', 'Monthly story subscriptions (service 102). — الاشتراكات الشهرية'],
  ['Gift cards', 'Gift codes: list what I bought, re-send the e-mail, redeem. — بطاقات الهدايا'],
  ['Printed cards (QR)', 'Printed cards with a QR code (service 100). — البطاقات المطبوعة'],
  ['Public links', 'No login: share links (/shared/{token}) and QR links (/q/{token}). — الروابط العامة'],
  ['Schools & nurseries', 'Schools, classrooms and class stories (service 103). — المدارس والحضانات'],
  ['Production', 'Staff pipeline: script review → recording → audio review. — خط الإنتاج'],
  ['Catalog (staff)', 'Staff management of categories, templates, plans, music, narrator samples. — إدارة الكتالوج'],
  ['Admin', 'Dashboard numbers, users, staff accounts, maintenance. — لوحة الإدارة'],
  ['Notifications', 'In-app notifications. — الإشعارات'],
  ['Health', 'Liveness probe. — فحص الصحة'],
];

const DESCRIPTION = [
  'Personalized audio stories for children (**"A Story With Your Name"** — حكاية باسمك).',
  '',
  '### Quick start',
  '1. Open **POST /auth/login** and press *Try it out* with one of the demo accounts below.',
  '2. The token is attached automatically (the 🔓 **Authorize** button turns closed). It lasts 15 minutes; **POST /auth/refresh** renews it.',
  '3. Every endpoint shows who may call it (**Roles**) at the top of its description.',
  '',
  '### Conventions',
  '* Success: `{ "success": true, "data": …, "meta"?: { total, page, limit, totalPages } }`',
  '* Error: `{ "success": false, "statusCode", "error", "message", "details"?, "path", "timestamp" }` (see **ErrorResponseDto**).',
  '* Money values are decimal **strings** (`"9.90"`); send amounts as numbers with at most 2 decimals.',
  '* Lists accept `page`, `limit` (max 50) and `search`.',
  '* Private files (audio, covers) are streamed only through authorized endpoints; call them with the `Authorization` header.',
  '',
  '### Demo accounts (after `npm run db:seed`)',
  '| Role | E-mail | Password |',
  '|---|---|---|',
  '| admin | admin@hekaya.local | Admin@12345 |',
  '| editor | editor@hekaya.local | Editor@12345 |',
  '| narrator | narrator1@hekaya.local | Narrator@12345 |',
  '| parent | parent@hekaya.local | Parent@12345 |',
  '| school_admin | school@hekaya.local | School@12345 |',
].join('\n');

type Op = Record<string, any>;

interface RouteInfo {
  roles?: string[];
  isPublic: boolean;
}

/** Reads @Controller / @Get… / @Roles / @Public straight from the code, so Swagger can never drift from the guards. */
function discoverRoutes(app: INestApplication): Map<string, RouteInfo> {
  const verbs = ['get', 'post', 'put', 'delete', 'patch', 'all', 'options', 'head']; // RequestMethod enum order
  const result = new Map<string, RouteInfo>();
  const container = app.get(ModulesContainer, { strict: false });
  const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);
  const join = (...parts: unknown[]) =>
    '/' +
    parts
      .map((p) => String(first(p) ?? '').replace(/^\/+|\/+$/g, ''))
      .filter(Boolean)
      .join('/');

  for (const mod of container.values()) {
    for (const wrapper of mod.controllers.values()) {
      const cls = wrapper.metatype as any;
      if (!cls?.prototype) continue;
      const base = Reflect.getMetadata(PATH_METADATA, cls);
      for (const name of Object.getOwnPropertyNames(cls.prototype)) {
        const fn = cls.prototype[name];
        if (typeof fn !== 'function') continue;
        const verb = Reflect.getMetadata(METHOD_METADATA, fn);
        if (verb === undefined) continue;
        const path = join(base, Reflect.getMetadata(PATH_METADATA, fn)).replace(/:([A-Za-z0-9_]+)/g, '{$1}');
        const roles = Reflect.getMetadata(ROLES_KEY, fn) ?? Reflect.getMetadata(ROLES_KEY, cls);
        const isPublic = !!(Reflect.getMetadata(IS_PUBLIC, fn) ?? Reflect.getMetadata(IS_PUBLIC, cls));
        result.set(`${verbs[verb]} ${path}`, { roles: roles?.length ? roles : undefined, isPublic });
      }
    }
  }
  return result;
}

const errorContent = { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponseDto' } } };

const ERRORS: Record<string, string> = {
  '400': 'Validation error (see `details`)',
  '401': 'Missing, invalid or expired access token',
  '403': 'Your role is not allowed to do this',
  '404': 'Not found (or not yours)',
  '429': 'Too many requests — slow down',
};

/** Business errors that the code can raise but no decorator declares (checked against the services). */
const EXTRA_ERRORS: Record<string, Record<string, string>> = {
  'post /auth/register': { '409': 'This e-mail is already registered' },
  'post /auth/login': { '401': 'Wrong e-mail or password', '403': 'This account is banned' },
  'post /auth/refresh': { '401': 'Refresh token invalid, expired or already used', '403': 'This account is banned' },
  'post /requests': { '402': 'No story credits left (when `submit` is true)' },
  'post /requests/{id}/submit': { '402': 'No story credits left', '409': 'This request was already submitted' },
  'post /requests/{id}/cancel': { '409': 'Production is already finished or the audio is in review' },
  'post /orders/{id}/pay': { '402': 'The payment failed (for example a declined card): you can try again' },
};

const TOKENS = { accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…', refreshToken: '3f2b8c1e-0d4a-4b7e-9c11-5a6f2d8e7b10.9a8b7c6d5e4f', expiresIn: 900 };
const USER = { id: 4, email: 'parent@hekaya.local', name: 'Sara Ahmad', role: 'parent', phone: null, locale: 'ar', isBanned: false, createdAt: '2026-11-20T09:00:00.000Z' };

/** Sample bodies for the answers people look at first. */
const SUCCESS_EXAMPLES: Record<string, unknown> = {
  'post /auth/login': { success: true, data: { user: USER, ...TOKENS } },
  'post /auth/register': { success: true, data: { user: USER, ...TOKENS } },
  'post /auth/refresh': { success: true, data: TOKENS },
  'get /credits/balance': { success: true, data: { remaining: 3 } },
};

const FILE_ROUTES: { suffix: string; contentType: string; schema: Op; description: string }[] = [
  { suffix: '/audio', contentType: 'audio/mpeg', schema: { type: 'string', format: 'binary' }, description: 'Audio stream (supports `Range` requests so players can seek)' },
  { suffix: '/cover', contentType: 'image/*', schema: { type: 'string', format: 'binary' }, description: 'Cover image' },
  { suffix: '/qr.svg', contentType: 'image/svg+xml', schema: { type: 'string' }, description: 'QR code as SVG' },
];

/** Adds what the controllers cannot say by themselves: roles, the success envelope, the shared error responses. */
function enrich(doc: OpenAPIObject, routes: Map<string, RouteInfo>) {
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const [verb, rawOp] of Object.entries(item as Record<string, Op>)) {
      const op = rawOp as Op;
      const info = routes.get(`${verb} ${path}`);
      const hasInput = !!op.requestBody || (op.parameters ?? []).length > 0;

      // 1) who can call it
      if (info) {
        const access = info.isPublic
          ? '🌐 **Public** — no token needed.'
          : info.roles
            ? `🔐 **Roles:** ${info.roles.map((r) => `\`${r}\``).join(', ')}`
            : '🔐 **Any signed-in user.**';
        op.description = op.description ? `${access}\n\n${op.description}` : access;
        if (info.roles) op['x-roles'] = info.roles;
        if (!info.isPublic && !op.security) op.security = [{ bearer: [] }];
      }
      const secured = !!op.security?.length;

      op.responses ??= {};
      const responses = op.responses as Record<string, Op>;

      // 2) success response: file download or the { success, data } envelope
      const okCode = Object.keys(responses).find((c) => c.startsWith('2'));
      const file = verb === 'get' ? FILE_ROUTES.find((f) => path.endsWith(f.suffix)) : undefined;
      if (file) {
        responses[okCode ?? '200'] = { description: file.description, content: { [file.contentType]: { schema: file.schema } } };
      } else if (okCode) {
        const ok = responses[okCode];
        const isList = (op.parameters ?? []).some((p: Op) => p.in === 'query' && p.name === 'page');
        const json = ok.content?.['application/json'];
        const inner = json?.schema as Op | undefined;
        const enveloped = !!inner && (!!inner.properties?.success || inner.example?.success !== undefined);
        if (!enveloped) {
          // every JSON answer goes through ResponseInterceptor: { success, data, meta? }
          const bare = !inner || (inner.type === 'object' && !inner.properties && !inner.$ref && !inner.allOf);
          const payload = bare ? { type: 'object' } : inner;
          ok.content = {
            'application/json': {
              ...(json ?? {}),
              schema: {
                type: 'object',
                properties: {
                  success: { type: 'boolean', example: true },
                  data: isList ? { type: 'array', items: payload } : payload,
                  ...(isList ? { meta: { $ref: '#/components/schemas/PaginationMetaDto' } } : {}),
                },
              },
            },
          };
        }
        if (!ok.description) ok.description = isList ? 'Paginated list' : 'Success';
        const example = SUCCESS_EXAMPLES[`${verb} ${path}`];
        if (example && ok.content?.['application/json']) ok.content['application/json'].example = example;
      }

      // 3) the shared error responses (only the ones that can really happen here)
      const wanted = ['429'];
      if (hasInput) wanted.push('400');
      if (secured) wanted.push('401');
      if (info?.roles) wanted.push('403');
      if (path.includes('{')) wanted.push('404');
      for (const code of wanted) {
        responses[code] = { description: responses[code]?.description ?? ERRORS[code], content: errorContent };
      }
      for (const [code, description] of Object.entries(EXTRA_ERRORS[`${verb} ${path}`] ?? {})) {
        responses[code] = { description, content: errorContent };
      }
      // decorator-defined errors (@ApiNotFoundResponse …) get the same body schema
      for (const [code, r] of Object.entries(responses)) {
        if (/^[45]/.test(code) && !r.content) r.content = errorContent;
      }
      op.responses = Object.fromEntries(Object.entries(responses).sort(([a], [b]) => a.localeCompare(b)));
    }
  }
}

/** The compiler plugin types a union such as 'boy' | 'girl' as "object"; with an enum it is really a string. */
function fixEnumTypes(doc: OpenAPIObject) {
  for (const schema of Object.values(doc.components?.schemas ?? {}) as Op[]) {
    for (const prop of Object.values(schema.properties ?? {}) as Op[]) {
      const target = prop.items ?? prop;
      if (target.type === 'object' && Array.isArray(target.enum) && target.enum.every((v: unknown) => typeof v === 'string')) target.type = 'string';
    }
  }
}

/** Builds the full OpenAPI document (also used by `npm run docs:openapi`, which needs no database). */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const builder = new DocumentBuilder()
    .setTitle('Hekaya Bismak API')
    .setDescription(DESCRIPTION)
    .setVersion(process.env.npm_package_version ?? '1.0')
    .setContact('Hekaya Bismak', '', 'no-reply@hekaya.local')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Access token from POST /auth/login (attached automatically in this page).' })
    .addServer(process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT ?? 3000}`, 'This server');
  for (const [name, description] of SWAGGER_TAGS) builder.addTag(name, description);

  const doc = SwaggerModule.createDocument(app, builder.build(), {
    extraModels: [ErrorResponseDto, PaginationMetaDto],
    operationIdFactory: (controllerKey, methodKey) => `${controllerKey.replace(/Controller$/, '')}_${methodKey}`,
  });
  enrich(doc, discoverRoutes(app));
  fixEnumTypes(doc);
  return doc;
}

const CSS = `
  .swagger-ui .topbar { background: #1f2347; padding: 10px 0; }
  .swagger-ui .topbar a span { display: none; }
  .swagger-ui .topbar a::after { content: 'حكاية باسمك · Hekaya Bismak API'; color: #ffc83d; font-weight: 700; font-size: 1.1rem; }
  .swagger-ui .info .title { color: #1f2347; }
  .swagger-ui .opblock-tag { border-bottom: 1px solid #dfe2f3; }
  .swagger-ui .opblock .opblock-summary-description { font-weight: 600; }
  .swagger-ui .btn.authorize { border-color: #2bb3a3; color: #1c8a7d; }
  .swagger-ui .btn.authorize svg { fill: #1c8a7d; }
`;

/** Mounts Swagger UI at /docs (JSON at /docs-json, YAML at /docs-yaml). */
export function setupSwagger(app: INestApplication) {
  const options: SwaggerCustomOptions = {
    customSiteTitle: 'Hekaya Bismak API · حكاية باسمك',
    customCss: CSS,
    jsonDocumentUrl: 'docs-json',
    yamlDocumentUrl: 'docs-yaml',
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      filter: true,
      displayRequestDuration: true,
      defaultModelsExpandDepth: 0,
      // Log in once: the token from /auth/login and /auth/refresh is attached to every later request.
      // (This function is copied into the page as text, so it must not use anything from this file.)
      responseInterceptor: (res: { ok: boolean; url: string; text: string }) => {
        try {
          if (res.ok && /\/auth\/(login|refresh)$/.test(res.url)) {
            const token = JSON.parse(res.text)?.data?.accessToken;
            const ui = (globalThis as any).ui;
            if (token && ui) ui.preauthorizeApiKey('bearer', token);
          }
        } catch {
          /* ignore */
        }
        return res;
      },
    },
  };
  SwaggerModule.setup('docs', app, buildOpenApiDocument(app), options);
}
