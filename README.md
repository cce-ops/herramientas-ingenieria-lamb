# Herramientas de Ingeniería (LAMB) — migración de `cce-ops/herramientas-ingenieria`

Herramientas educativas para la asignatura **Projectes d'Enginyery**, reempaquetadas
sobre la plantilla [`lamb-tool-template`](https://github.com/Lamb-Project/lamb-tool-template)
para poder integrarse como actividad **LTI 1.1** en Atenea/Moodle.

## Stack

| Capa | Tecnología |
|------|------------|
| Backend | Python 3.12 + FastAPI + Uvicorn |
| Plantillas web | Jinja2 + HTML/JS vanilla (sin framework de compilación) |
| Base de datos | SQLite (sin ORM, un solo archivo `db.py`) |
| IA | LAMB (API compatible con OpenAI), clave solo en servidor |
| Despliegue | Docker / Docker Compose o `uvicorn` directo |
| Integración LMS | LTI 1.1 (OAuth 1.0a HMAC-SHA1) + Basic Outcomes (passback de notas) |

## Estructura del repositorio

```
.
├── app/
│   ├── main.py              # ensambla FastAPI y monta routers
│   ├── config.py            # boot config (env obligatorios)
│   ├── db.py                # SQLite: usuarios, sesiones, notas, mensajes, actividades
│   ├── settings_store.py    # config en tiempo de ejecución (BD, editada en /admin)
│   ├── sessions.py          # sesiones LTI + sesiones de administración
│   ├── lamb_client.py       # cliente a la API OpenAI-compatible de LAMB
│   ├── lti/
│   │   ├── validation.py    # validación OAuth 1.0a de lanzamientos entrantes
│   │   └── outcomes.py      # replaceResult (envío de notas al LMS)
│   ├── routers/
│   │   ├── lti_launch.py    # puerta de entrada LTI
│   │   ├── chat.py          # chat estudiante ↔ LAMB
│   │   ├── instructor.py    # setup, dashboard, set/send grades
│   │   ├── admin.py         # consola de administración (/admin)
│   │   └── tools.py         # las 3 herramientas de ingeniería (viabilidad, planificador, diseño)
│   ├── tools/
│   │   └── calculations.py  # lógica de cálculo pura (portada del repo original)
│   ├── static/              # CSS + JS (viabilidad.js, planificador.js, diseno.js, chat.js, tools.js)
│   └── templates/           # Jinja2 (base, selector, viabilidad, planificador, diseno, chat, setup, dashboard, admin, admin_login, waiting)
├── tests/
│   └── test_*.py
├── data/                    # SQLite (volumen en Docker)
├── Dockerfile
├── docker-compose.yaml
├── requirements.txt
├── requirements-dev.txt
├── .env.example
└── LICENSE (GPL-3.0)
```

## Puesta en marcha local

### Con Docker (recomendado)

```bash
git clone https://github.com/cce-ops/herramientas-ingenieria-lamb.git
cd herramientas-ingenieria-lamb
cp .env.example .env
# Edita .env y rellena ADMIN_USERNAME, ADMIN_PASSWORD, PUBLIC_BASE_URL
docker compose up --build
```

La herramienta queda en `http://localhost:8080`.

### Sin Docker

```bash
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edita .env y rellena los obligatorios
uvicorn app.main:app --port 8080
```

## Registro en Atenea / Moodle

1. Arranca la herramienta y abre `/admin` (credenciales de `.env`).
2. Rellena:
   - **URL base de LAMB** y **clave de API** (proporcionadas por el equipo LAMB de la UPC).
   - **Consumer key LTI** y **secreto compartido** (el mismo par que pondrás en el LMS).
3. La página te muestra la **URL de lanzamiento LTI** (`PUBLIC_BASE_URL/lti/launch`).
4. En Atenea/Moodle, crea una actividad **Herramienta externa (LTI)** con esa URL, el consumer key y el secreto.
5. Cuando un estudiante o profesor lance la actividad, se crea su sesión y se le dirige a las herramientas (estudiante) o al setup/dashboard (profesor).

## Herramientas incluidas

| Herramienta | Qué hace | ¿IA? |
|-------------|----------|------|
| **Viabilidad** | VAN, TIR, Payback a partir de inversión y flujos de caja | No |
| **Planificador** | PERT/CPM, camino crítico, Gantt, matriz de Zaderenko | No |
| **Diseño de Producto** | PDS, AMFE (NPR), Ishikawa, QFD | PDS/Ishikawa usan LAMB si está configurado |
| **Chat** | Conversación con asistente LAMB | Sí (LAMB) |

## Pruebas

```bash
pip install -r requirements-dev.txt
pytest tests/ -v
```

## Licencia

GPL-3.0 (misma que `lamb-tool-template`), para poder plegarse después al ecosistema LAMB como extensión.

## Notas de migración desde `cce-ops/herramientas-ingenieria`

- Se **quitó Streamlit**. La lógica de cálculo se porteó a `app/tools/calculations.py` (funciones puras, sin estado de sesión de Streamlit).
- El frontend de cada herramienta es ahora una página HTML/JS que llama a endpoints JSON de FastAPI (`/tools/.../calcular`).
- Se añadió la capa LTI 1.1 completa: validación de firmas, sesiones, passback de notas (`replaceResult`) y consola de administración.
- Las respuestas de IA (PDS, Ishikawa) ahora pasan por **LAMB** (clave solo en servidor) en lugar de pedir API Key de Gemini al usuario.

## Próximos pasos

1. Crear este repositorio en GitHub bajo `cce-ops/herramientas-ingenieria-lamb` (u otro nombre).
2. Subir este código.
3. Acordar con el equipo LAMB (`suport.lamb@suport.upc.edu`) los valores de LAMB API base y clave.
4. Registrar la herramienta en Atenea como actividad LTI externa.
