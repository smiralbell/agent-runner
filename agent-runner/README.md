# agent-runner

Microservicio mínimo para ejecutar **pasos** de navegación (goto, click, type, wait, extract, screenshot) sobre un navegador remoto (por ejemplo **Browserless**). Ideal para llamarlo desde **n8n** u otro backend.

## Endpoints

- `GET /healthz` → `{ ok: true }`
- `POST /run` → Body:
```json
{
  "steps": [
    { "action":"goto",  "target":"https://example.com" },
    { "action":"click", "target":"text=More information" },
    { "action":"wait",  "value": 1000 },
    { "action":"extract","target":"body","value":"text" },
    { "action":"screenshot","target":"" }
  ]
}
```
Respuesta:
```json
{
  "ok": true,
  "url": "...",
  "title": "...",
  "outputs": [ { ... } ]
}
```

## Despliegue rápido en EasyPanel (Buildpacks)

1. Crea una **App** apuntando a este repo.
2. Build command: `npm install --only=prod`
3. Start command: `npm start`
4. Internal port: `3000`
5. Añade la variable de entorno:
   - `BROWSERLESS_WSS=wss://TU-DOMINIO-DE-BROWSERLESS?token=TU_TOKEN`
6. Deploy.

## cURL de prueba

```bash
curl https://TU-AGENT-RUNNER/healthz

curl -X POST "https://TU-AGENT-RUNNER/run"   -H "Content-Type: application/json"   -d '{
    "steps":[
      { "action":"goto",  "target":"https://example.com" },
      { "action":"click", "target":"text=More information" },
      { "action":"wait",  "value": 1000 },
      { "action":"extract","target":"body","value":"text" },
      { "action":"screenshot" }
    ]
  }'
```

## Notas
- No guardes tu token en el repo. Ponlo en las **Environment Variables** de EasyPanel.
- Este servicio usa **playwright-core** y se conecta por **CDP** al navegador remoto (Browserless).
