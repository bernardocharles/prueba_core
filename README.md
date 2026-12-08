# GEO Insights

Webapp para auditar **qué entiende la IA de una marca**: señales técnicas para motores generativos
(ChatGPT, Claude, Perplexity, AI Overviews) + interpretación del contenido web y social con Claude,
presentado como tablero de datos.

## Arquitectura

```
Next.js 15 (UI + API gateway)
 ├─ /api/audits            POST crea auditoría → after() → orquestador (polling desde la UI)
 ├─ /api/services/{name}   cada microservicio invocable por separado (sin persistir)
 ├─ /api/brands
 └─ src/services/          microservicios puros: PageContext → { checks, score, data }
      fetcher       descarga única (HTML, headers, robots.txt, llms.txt) con defensa SSRF
      access        robots.txt por bot (15 bots IA) + sondeo HTTP con su User-Agent (CDN/WAF)
      indexability  status, noindex, nosnippet/max-snippet, canónica, title/description, lang
      render        contenido legible sin JS, app-shell vacío, proporción texto/HTML
      structured    JSON-LD (@graph), Organization, sameAs, tipos citables, FAQ
      llms          /llms.txt (H1, resumen, secciones) y /llms-full.txt
      content       respuesta directa, preguntas, estructura, datos/fuentes, autoría, legibilidad
      social        Open Graph, Twitter card, perfiles enlazados
      insights      Claude: resumen IA, temas, tono, sentimiento, entidades, brechas, citabilidad,
                    coherencia web ↔ posts sociales
Firestore (no relacional)  brands/{id}, audits/{id} (results.{service} embebido)
```

Sin credenciales de Firebase se usa un almacén local (`.data/geo-store.json`) con la misma interfaz.

## Desarrollo

```bash
cp .env.example .env.local   # ANTHROPIC_API_KEY (o `ant auth login`) para el servicio insights
npm install
npm run dev                  # http://localhost:3000
npm test
```

Firestore local: `npm i -g firebase-tools && npm run emulators` y `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`.

## Despliegue (Firebase App Hosting)

`firebase deploy --only firestore` (reglas + índices) y conectar el repo en App Hosting;
`apphosting.yaml` define el secreto `anthropic-api-key`.

## Pendiente

- Google Search Console (OAuth) para estado real de indexación y canónica elegida por Google.
- Render con navegador headless para comparar HTML inicial vs DOM final.
- Ingesta directa de redes (APIs de Meta/TikTok) en lugar de pegar posts.
- Auth (Firebase Auth) y rate limiting por usuario.
