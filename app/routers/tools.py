"""Páginas y endpoints de cálculo de las tres herramientas de ingeniería.

Se protegen con sesión LTI (estudiante o profesorado). Los cálculos son
endpoints JSON que el frontend llama mediante fetch; las páginas se renderizan
con Jinja2.

Herramientas:
  - /tools              → selector de herramienta
  - /tools/viabilidad   → VAN, TIR, Payback
  - /tools/planificador → PERT/CPM (básico) y Zaderenko (avanzado)
  - /tools/diseno       → PDS, AMFE, Ishikawa, QFD

Rutas demo (solo para pruebas locales, sin LMS):
  - GET  /demo/viabilidad
  - GET  /demo/planificador
  - GET  /demo/diseno
  - POST /demo/viabilidad/calcular
  - POST /demo/planificador/calcular
  - POST /demo/diseno/calcular
"""

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.templating import Jinja2Templates

import datetime as _dt

from .. import db, sessions
from ..tools import calculations, evm as evm_calc

router = APIRouter()
templates = Jinja2Templates(directory="app/templates")

# --- Rutas demo para ver la interfaz sin LMS (solo pruebas locales) ---

@router.get("/demo/viabilidad", response_class=HTMLResponse)
def demo_viabilidad_page(request: Request):
    return templates.TemplateResponse(request, "viabilidad.html", {
        "session_token": "demo",
        "is_instructor": True,
    })


@router.get("/demo/planificador", response_class=HTMLResponse)
def demo_planificador_page(request: Request):
    return templates.TemplateResponse(request, "planificador.html", {
        "session_token": "demo",
        "is_instructor": True,
    })


@router.get("/demo/diseno", response_class=HTMLResponse)
def demo_diseno_page(request: Request):
    return templates.TemplateResponse(request, "diseno.html", {
        "session_token": "demo",
        "is_instructor": True,
    })


# --- Rutas demo POST para calcular sin sesión LTI ---

@router.post("/demo/viabilidad/calcular")
async def demo_viabilidad_calcular(request: Request):
    body = await request.json()
    inversion = float(body.get("inversion_inicial", 0))
    tasa = float(body.get("tasa_descuento", 0)) / 100.0
    flujos = body.get("flujos", [])
    resultado = calculations.calcular_viabilidad(inversion, tasa, flujos)
    return JSONResponse(resultado)


@router.post("/demo/planificador/calcular")
async def demo_planificador_calcular(request: Request):
    body = await request.json()
    modo = body.get("modo", "basico")

    if modo == "avanzado":
        actividades = body.get("actividades", [])
        resultado = calculations.calcular_zaderenko(actividades)
        return JSONResponse(resultado)

    # Modo básico (con soporte PERT)
    tareas = body.get("tareas", [])
    fecha_inicio_str = body.get("fecha_inicio")
    usar_pert = bool(body.get("usar_pert", False))
    fecha_inicio = _dt.date.today()
    if fecha_inicio_str:
        fecha_inicio = _dt.date.fromisoformat(fecha_inicio_str)
    resultado = calculations.calcular_planificador_basico(tareas, fecha_inicio, usar_pert=usar_pert)
    return JSONResponse(resultado)


@router.post("/demo/evm/estandar")
async def demo_evm_estandar(request: Request):
    body = await request.json()
    bac = float(body.get("bac", 0))
    periodos = body.get("periodos", [])
    resultado = evm_calc.calcular_evm_estandar(bac, periodos)
    return JSONResponse(resultado)


@router.post("/demo/evm/actividad")
async def demo_evm_actividad(request: Request):
    body = await request.json()
    bac = float(body.get("bac", 0))
    ac = float(body.get("ac", 0))
    actividades = body.get("actividades", [])
    plan = body.get("plan_por_actividad", {})
    resultado = evm_calc.calcular_evm_actividad(bac, ac, actividades, plan)
    return JSONResponse(resultado)


@router.post("/demo/diseno/calcular")
async def demo_diseno_calcular(request: Request):
    body = await request.json()
    sub = body.get("sub", "amfe")

    if sub == "amfe":
        filas = body.get("filas", [])
        resultado = calculations.calcular_amfe(filas)
        return JSONResponse({"filas": resultado})

    if sub == "qfd":
        requisitos = body.get("requisitos", [])
        tecnicas = body.get("tecnicas", [])
        matriz = body.get("matriz", [])
        resultado = calculations.calcular_qfd(requisitos, tecnicas, matriz)
        return JSONResponse(resultado)

    if sub == "pds":
        texto = body.get("texto", "")
        resultado = calculations.evaluar_pds(texto)
        return JSONResponse(resultado)

    if sub == "ishikawa":
        problema = body.get("problema", "")
        resultado = calculations.analizar_ishikawa(problema)
        return JSONResponse(resultado)

    return JSONResponse({"error": "sub-herramienta desconocida"}, status_code=400)


def _session(request: Request) -> dict:
    return sessions.resolve_session(request)


# ---------------------------------------------------------------------------
# Selector
# ---------------------------------------------------------------------------

@router.get("/tools", response_class=HTMLResponse)
def tools_selector(request: Request):
    session = _session(request)
    return templates.TemplateResponse(request, "tools_selector.html", {
        "session_token": session["token"],
        "is_instructor": session["is_instructor"],
    })


# ===========================================================================
# VIABILIDAD
# ===========================================================================

@router.get("/tools/viabilidad", response_class=HTMLResponse)
def viabilidad_page(request: Request):
    session = _session(request)
    return templates.TemplateResponse(request, "viabilidad.html", {
        "session_token": session["token"],
        "is_instructor": session["is_instructor"],
    })


@router.post("/tools/viabilidad/calcular")
async def viabilidad_calcular(request: Request):
    _session(request)
    body = await request.json()
    inversion = float(body.get("inversion_inicial", 0))
    tasa = float(body.get("tasa_descuento", 0)) / 100.0
    flujos = body.get("flujos", [])
    resultado = calculations.calcular_viabilidad(inversion, tasa, flujos)
    return JSONResponse(resultado)


# ===========================================================================
# PLANIFICADOR
# ===========================================================================

@router.get("/tools/planificador", response_class=HTMLResponse)
def planificador_page(request: Request):
    session = _session(request)
    return templates.TemplateResponse(request, "planificador.html", {
        "session_token": session["token"],
        "is_instructor": session["is_instructor"],
    })


@router.post("/tools/planificador/calcular")
async def planificador_calcular(request: Request):
    _session(request)
    body = await request.json()
    modo = body.get("modo", "basico")

    if modo == "avanzado":
        actividades = body.get("actividades", [])
        resultado = calculations.calcular_zaderenko(actividades)
        return JSONResponse(resultado)

    # Modo básico (con soporte PERT)
    tareas = body.get("tareas", [])
    fecha_inicio_str = body.get("fecha_inicio")
    usar_pert = bool(body.get("usar_pert", False))
    fecha_inicio = _dt.date.today()
    if fecha_inicio_str:
        fecha_inicio = _dt.date.fromisoformat(fecha_inicio_str)
    resultado = calculations.calcular_planificador_basico(tareas, fecha_inicio, usar_pert=usar_pert)
    return JSONResponse(resultado)


# ===========================================================================
# DISEÑO DE PRODUCTO
# ===========================================================================

@router.get("/tools/diseno", response_class=HTMLResponse)
def diseno_page(request: Request):
    session = _session(request)
    return templates.TemplateResponse(request, "diseno.html", {
        "session_token": session["token"],
        "is_instructor": session["is_instructor"],
    })


@router.post("/tools/diseno/calcular")
async def diseno_calcular(request: Request):
    _session(request)
    body = await request.json()
    sub = body.get("sub", "amfe")

    if sub == "amfe":
        filas = body.get("filas", [])
        resultado = calculations.calcular_amfe(filas)
        return JSONResponse({"filas": resultado})

    if sub == "qfd":
        requisitos = body.get("requisitos", [])
        tecnicas = body.get("tecnicas", [])
        matriz = body.get("matriz", [])
        resultado = calculations.calcular_qfd(requisitos, tecnicas, matriz)
        return JSONResponse(resultado)

    if sub == "pds":
        texto = body.get("texto", "")
        resultado = calculations.evaluar_pds(texto)
        return JSONResponse(resultado)

    if sub == "ishikawa":
        problema = body.get("problema", "")
        resultado = calculations.analizar_ishikawa(problema)
        return JSONResponse(resultado)

    return JSONResponse({"error": "sub-herramienta desconocida"}, status_code=400)
