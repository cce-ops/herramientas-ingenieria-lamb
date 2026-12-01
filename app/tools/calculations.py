"""Lógica de cálculo pura de las tres herramientas de ingeniería.

Portada de `cce-ops/herramientas-ingenieria` (views/diseno_producto.py,
views/planificador.py, views/viabilidad.py). Aquí no hay Streamlit:
solo funciones que reciben datos y devuelven diccionarios/listas listas para
serializar a JSON y mostrar en el frontend.

Las funciones mantienen los mismos nombres y comportamiento que el original,
incluyendo las decisiones de diseño que los tests fijan (por ejemplo, AMFE
marca 🔴 solo cuando Severidad >= 9, aunque el texto de ayuda diga otra cosa).
"""

from __future__ import annotations

import datetime as _dt
import math
from typing import Any

import networkx as nx
import numpy as np
import numpy_financial as npf

# ---------------------------------------------------------------------------
# Utilidades numéricas
# ---------------------------------------------------------------------------


def _round2(x: float | None) -> float | None:
    if x is None:
        return None
    return round(float(x), 2)


# ===========================================================================
# 1. VIABILIDAD (VAN, TIR, Payback)
# ===========================================================================

def calcular_viabilidad(inversion_inicial: float, tasa_descuento: float,
                        flujos: list[float]) -> dict[str, Any]:
    """Calcula VAN, TIR y Payback para una inversión y una serie de flujos.

    Parámetros
    ----------
    inversion_inicial : float
        Inversión en el periodo 0 (se trata como flujo negativo en t=0).
    tasa_descuento : float
        Tasa de descuento anual (ej. 0.05 para 5%).
    flujos : list[float]
        Flujos de caja netos por periodo (t=1..n).

    Devuelve
    --------
    dict con VAN, TIR, Payback y la tabla de flujos descontados.
    """
    # El flujo en t=0 es -inversion_inicial
    cash_flows = [-inversion_inicial] + list(flujos)

    # VAN
    van = npf.npv(tasa_descuento, cash_flows)

    # TIR — numpy_financial puede devolver nan si no hay cambio de signo
    try:
        tir = npf.irr(cash_flows)
        if tir is None or math.isnan(tir):
            tir = None
    except Exception:
        tir = None

    # Payback con interpolación lineal
    acumulado = 0.0
    payback = None
    for i, cf in enumerate(cash_flows):
        acumulado += cf
        if acumulado >= 0 and i > 0:
            prev = acumulado - cf
            # payback = (i-1) + (0 - prev) / (cf)
            payback = (i - 1) + (0.0 - prev) / cf if cf != 0 else float(i - 1)
            break

    # Tabla de flujos descontados para el frontend
    tabla = []
    acumulado_descontado = 0.0
    for i, cf in enumerate(cash_flows):
        dfactor = 1.0 / ((1.0 + tasa_descuento) ** i)
        dc = cf * dfactor
        acumulado_descontado += dc
        tabla.append({
            "periodo": i,
            "flujo": round(cf, 2),
            "factor_descuento": round(dfactor, 6),
            "flujo_descontado": round(dc, 2),
            "acumulado": round(acumulado_descontado, 2),
        })

    return {
        "inversion_inicial": round(inversion_inicial, 2),
        "tasa_descuento": round(tasa_descuento, 4),
        "van": _round2(van),
        "tir": _round2(tir * 100) if tir is not None else None,  # en %
        "payback": _round2(payback),
        "tabla": tabla,
    }


# ===========================================================================
# 2. PLANIFICADOR — MODO BÁSICO (PERT/CPM, AON)
# ===========================================================================

def calcular_planificador_basico(
    tareas: list[dict[str, Any]], fecha_inicio: _dt.date
) -> dict[str, Any]:
    """Calcula el camino crítico (PERT/CPM, red AON) para una lista de tareas.

    Cada tarea es un dict con claves:
        id, nombre (o tarea), duracion, predecesores (lista o string separada por comas)

    Devuelve dict con duracion_total, tabla (lista de dict con ES, EF, LS, LF,
    holgura, critica), y datos de Gantt.
    """
    # Construir grafo dirigido
    G = nx.DiGraph()
    duraciones = {}
    nombres = {}

    for t in tareas:
        tid = str(t.get("id") or t.get("tarea") or t.get("nombre"))
        dur = float(t.get("duracion", t.get("Duración", 0)))
        nombre = str(t.get("nombre") or t.get("tarea") or tid)
        duraciones[tid] = dur
        nombres[tid] = nombre
        G.add_node(tid)

    for t in tareas:
        tid = str(t.get("id") or t.get("tarea") or t.get("nombre"))
        preds_raw = t.get("predecesores", t.get("Predecesores", ""))
        if isinstance(preds_raw, str):
            preds = [p.strip() for p in preds_raw.split(",") if p.strip()]
        elif isinstance(preds_raw, list):
            preds = [str(p) for p in preds_raw]
        else:
            preds = []
        for pid in preds:
            G.add_edge(pid, tid)

    # Detectar ciclos
    try:
        nx.find_cycle(G)
        ciclo = True
    except nx.NetworkXNoCycle:
        ciclo = False

    if ciclo:
        return {
            "error": "ciclo",
            "mensaje": "Se detectó un ciclo en las precedencias de las tareas. No se puede calcular el camino crítico.",
        }

    # Orden topológico
    orden = list(nx.topological_sort(G))

    # Pase adelante: ES, EF
    es = {}
    ef = {}
    for tid in orden:
        if not list(G.predecessors(tid)):
            es[tid] = 0.0
        else:
            es[tid] = max(ef[p] for p in G.predecessors(tid))
        ef[tid] = es[tid] + duraciones[tid]

    duracion_total = max(ef.values()) if ef else 0.0

    # Pase atrás: LF, LS
    lf = {}
    ls = {}
    for tid in reversed(orden):
        if not list(G.successors(tid)):
            lf[tid] = duracion_total
        else:
            lf[tid] = min(ls[s] for s in G.successors(tid))
        ls[tid] = lf[tid] - duraciones[tid]

    # Tabla
    tabla = []
    for tid in orden:
        holgura = ls[tid] - es[tid]
        critica = holgura == 0
        tabla.append({
            "id": tid,
            "actividad": nombres[tid],
            "duracion": duraciones[tid],
            "ES": es[tid],
            "EF": ef[tid],
            "LS": ls[tid],
            "LF": lf[tid],
            "holgura": holgura,
            "critica": critica,
            "CC": "Sí" if critica else "No",  # clave usada por los tests
        })

    # Datos de Gantt
    gantt = {
        "tareas": [r["actividad"] for r in tabla],
        "inicio": [r["ES"] for r in tabla],
        "fin": [r["EF"] for r in tabla],
        "critica": ["Sí" if r["critica"] else "No" for r in tabla],
    }

    # Fechas calendario
    fecha_inicio_dt = _dt.datetime.combine(fecha_inicio, _dt.time.min)
    for r in tabla:
        r["fecha_inicio"] = (fecha_inicio_dt + _dt.timedelta(days=r["ES"])).date().isoformat()
        r["fecha_fin"] = (fecha_inicio_dt + _dt.timedelta(days=r["EF"])).date().isoformat()

    return {
        "duracion_total": duracion_total,
        "fecha_fin_proyecto": (fecha_inicio_dt + _dt.timedelta(days=duracion_total)).date().isoformat(),
        "tabla": tabla,
        "gantt": gantt,
        "ciclo": False,
    }


# ===========================================================================
# 3. PLANIFICADOR — MODO AVANZADO (ZADERENKO)
# ===========================================================================

def calcular_zaderenko(actividades: list[dict[str, Any]]) -> dict[str, Any]:
    """Calcula la matriz de Zaderenko para actividades con nodos sucesos.

    Cada actividad es un dict con: id, suceso_inicio, suceso_fin, duracion.
    Devuelve la matriz homogénea (todo texto) con t_i*, t_j, etc.
    """
    # Recoger todos los nodos sucesos
    nodos = set()
    for a in actividades:
        nodos.add(a["suceso_inicio"])
        nodos.add(a["suceso_fin"])
    nodos_ordenados = sorted(nodos)

    n = len(nodos_ordenados)
    # Matriz n x n de cadenas vacías
    matriz = [["" for _ in range(n)] for _ in range(n)]

    # Índices de nodo
    idx = {nodo: i for i, nodo in enumerate(nodos_ordenados)}

    # Rellenar duraciones
    for a in actividades:
        i = idx[a["suceso_inicio"]]
        j = idx[a["suceso_fin"]]
        matriz[i][j] = str(a["duracion"])

    # t_i* y t_j (paso adelante y atrás)
    # t_i*: momento más temprano en que puede ocurrir el suceso i
    t_i_estrella = [0.0] * n
    for j in range(1, n):
        mejores = []
        for i in range(j):
            if matriz[i][j] != "":
                mejores.append(t_i_estrella[i] + float(matriz[i][j]))
        if mejores:
            t_i_estrella[j] = max(mejores)

    # t_j: momento más tarde (paso atrás, desde el final)
    t_j = [0.0] * n
    t_j[n - 1] = t_i_estrella[n - 1]
    for i in range(n - 2, -1, -1):
        peores = []
        for j in range(i + 1, n):
            if matriz[i][j] != "":
                peores.append(t_j[j] - float(matriz[i][j]))
        if peores:
            t_j[i] = min(peores)

    # Construir dict para JSON (filas con etiquetas)
    filas = {}
    for i, nodo in enumerate(nodos_ordenados):
        fila = {}
        for j, nodo2 in enumerate(nodos_ordenados):
            fila[nodo2] = matriz[i][j]
        filas[nodo] = fila

    return {
        "nodos": nodos_ordenados,
        "matriz": filas,
        "t_i_estrella": {nodos_ordenados[i]: t_i_estrella[i] for i in range(n)},
        "t_j": {nodos_ordenados[i]: t_j[i] for i in range(n)},
        "duracion_proyecto": t_i_estrella[n - 1],
    }


# ===========================================================================
# 4. DISEÑO DE PRODUCTO — AMFE
# ===========================================================================

def calcular_amfe(filas: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Calcula NPR = Severidad × Ocurrencia × Detección para cada fila.

    Cada fila es un dict con claves: componente, modo_fallo, severidad, ocurrencia, deteccion.
    Devuelve lista con NPR calculado y sugerencia según el comportamiento original:
      - S >= 9 -> "🔴 Acción Urgente"
      - S < 9  -> "🟠 Prioridad Media-Alta" (independientemente del NPR)
    """
    resultado = []
    for f in filas:
        s = float(f.get("severidad", f.get("S", 0)))
        o = float(f.get("ocurrencia", f.get("O", 0)))
        d = float(f.get("deteccion", f.get("D", 0)))
        npr = s * o * d

        if s >= 9:
            sugerencia = "🔴 Acción Urgente"
        else:
            sugerencia = "🟠 Prioridad Media-Alta"

        resultado.append({
            **f,
            "npr": npr,
            "npr_calculado": npr,
            "sugerencia_sistema": sugerencia,
        })
    return resultado


# ===========================================================================
# 5. DISEÑO DE PRODUCTO — QFD (Casa de la Calidad)
# ===========================================================================

def calcular_qfd(requisitos: list[dict[str, Any]],
                 tecnicas: list[dict[str, Any]],
                 matriz_relacion: list[list[float]]) -> dict[str, Any]:
    """Calcula puntuaciones absolutas de QFD.

    requisitos: [{id, nombre, importancia}]
    tecnicas: [{id, nombre}]
    matriz_relacion: lista de listas (filas = requisitos, cols = técnicas) con valores de relación.

    Puntuación absoluta de un requisito = suma(importancia_requisito × relación) sobre técnicas.
    """
    filas = []
    for i, req in enumerate(requisitos):
        imp = float(req.get("importancia", 0))
        puntuacion = 0.0
        for j in range(len(tecnicas)):
            val = float(matriz_relacion[i][j]) if i < len(matriz_relacion) and j < len(matriz_relacion[i]) else 0.0
            puntuacion += imp * val
        filas.append({
            "id": req.get("id", i),
            "requisito": req.get("nombre", f"Requisito {i+1}"),
            "importancia": imp,
            "puntuacion_absoluta": round(puntuacion, 2),
        })

    total = sum(f["puntuacion_absoluta"] for f in filas)
    return {
        "filas": filas,
        "total": round(total, 2),
    }


# ===========================================================================
# 6. DISEÑO DE PRODUCTO — PDS (Especificaciones de Diseño de Producto)
# ===========================================================================

def evaluar_pds(texto_entrada: str) -> dict[str, Any]:
    """Análisis heurístico de PDS cuando no hay IA disponible.

    Extrae requisitos funcionales y no funcionales de forma muy simple.
    Se mantiene como fallback si no se configura LAMB/IA.
    """
    lineas = [l.strip() for l in texto_entrada.splitlines() if l.strip()]
    requisitos = []
    for i, linea in enumerate(lineas):
        requisitos.append({
            "id": f"RF{i+1}",
            "descripcion": linea,
            "tipo": "Funcional" if any(p in linea.lower() for p in ["debe", "permite", "posibilita"]) else "No funcional",
        })
    return {
        "texto_entrada": texto_entrada,
        "requisitos": requisitos,
        "total": len(requisitos),
    }


# ===========================================================================
# 7. DISEÑO DE PRODUCTO — Ishikawa (Diagrama Causa-Efecto)
# ===========================================================================

def analizar_ishikawa(problema: str) -> dict[str, Any]:
    """Análisis de causa-efecto heurístico como fallback sin IA.

    Devuelve categorías típicas (Mano, Máquina, Material, Método, Medio, Medida)
    con posibles causas vacías para que el usuario las rellene.
    """
    categorias = ["Mano de obra", "Máquinas", "Materiales", "Métodos", "Medio ambiente", "Medidas"]
    return {
        "problema": problema,
        "categorias": [{"nombre": c, "causas": []} for c in categorias],
    }
