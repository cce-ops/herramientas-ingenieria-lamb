/* Planificador — interactividad */
(function () {
  const $ = window.tools.$id;
  const post = window.tools.postJSON;
  const show = window.tools.showResult;

  const msg = $("msgPlan");
  const msgZad = $("msgPlanZad");

  let modoActual = "basico";

  window.app = window.app || {};

  window.app.modo = function (m) {
    modoActual = m;
    $("panel-basico").classList.toggle("hidden", m !== "basico");
    $("panel-avanzado").classList.toggle("hidden", m !== "avanzado");
    $("tab-basico").classList.toggle("active", m === "basico");
    $("tab-avanzado").classList.toggle("active", m === "avanzado");
  };

  window.app.calcPlanificador = async function (m) {
    try {
      const targetMsg = m === "avanzado" ? msgZad : msg;
      targetMsg.textContent = "Calculando…";

      if (m === "avanzado") {
        const raw = $("actividades-avanzado").value;
        const actividades = [];
        for (const line of raw.split("\n")) {
          const parts = line.split(",").map(s => s.trim());
          if (parts.length >= 4) {
            actividades.push({ id: parts[0], duracion: parseFloat(parts[1]), suceso_inicio: parts[2], suceso_fin: parts[3] });
          }
        }
        if (actividades.length === 0) { targetMsg.textContent = "Introduce al menos una actividad."; return; }
        const r = await post("/tools/planificador/calcular", { modo: "avanzado", actividades });
        targetMsg.textContent = "";
        $("duracion-zad").textContent = r.duracion_proyecto != null ? r.duracion_proyecto.toFixed(2) : "—";

        // Renderizar matriz como tabla
        const nodos = r.nodos;
        let html = "<table><thead><tr><th></th>";
        for (const n2 of nodos) html += `<th>${n2}</th>`;
        html += "</tr></thead><tbody>";
        for (const n1 of nodos) {
          html += `<tr><th>${n1}</th>`;
          for (const n2 of nodos) {
            const v = r.matriz[n1]?.[n2] ?? "";
            html += `<td class='numa'>${v !== "" ? v : "—"}</td>`;
          }
          html += "</tr>";
        }
        html += "</tbody></table>";
        show("tabla-plan-zad", html);
      } else {
        const raw = $("tareas-basico").value;
        const tareas = [];
        for (const line of raw.split("\n")) {
          const parts = line.split(",").map(s => s.trim());
          if (parts.length >= 2) {
            tareas.push({ id: parts[0], duracion: parseFloat(parts[1]), predecesores: parts.length > 2 ? parts[2] : "" });
          }
        }
        if (tareas.length === 0) { targetMsg.textContent = "Introduce al menos una tarea."; return; }
        const fecha = $("fecha-inicio").value || new Date().toISOString().split("T")[0];
        const r = await post("/tools/planificador/calcular", { modo: "basico", tareas, fecha_inicio: fecha });
        targetMsg.textContent = "";

        if (r.error) {
          show("tabla-plan-basic", `<div class="bad">${r.mensaje}</div>`);
          $("resumen-plan-basic").textContent = "";
          return;
        }

        $("resumen-plan-basic").textContent = `Duración total: ${r.duracion_total} días laborables · Fecha de fin: ${r.fecha_fin_proyecto}`;
        let html = "<table><thead><tr><th>ID</th><th>Actividad</th><th class='numa'>Dur.</th><th class='numa'>ES</th><th class='numa'>EF</th><th class='numa'>LS</th><th class='numa'>LF</th><th class='numa'>Holg.</th><th>Crítica</th></tr></thead><tbody>";
        for (const t of r.tabla) {
          const cls = t.critica ? "ok" : "";
          html += `<tr><td>${t.id}</td><td>${t.actividad}</td><td class='numa'>${t.duracion}</td><td class='numa'>${t.ES}</td><td class='numa'>${t.EF}</td><td class='numa'>${t.LS}</td><td class='numa'>${t.LF}</td><td class='numa'>${t.holgura}</td><td class='${cls}'>${t.CC}</td></tr>`;
        }
        html += "</tbody></table>";
        show("tabla-plan-basic", html);

        // Gantt simple con Canvas
        const canvas = $("gantt-basico");
        const ctx = canvas.getContext("2d");
        const w = canvas.parentElement.clientWidth || 700;
        canvas.width = w;
        canvas.height = 40 + r.tabla.length * 26;
        const h = canvas.height;
        const maxX = Math.max(...r.gantt.fin, 1);
        const scale = (w - 100) / maxX;
        const startX = 100;
        ctx.clearRect(0, 0, w, h);
        ctx.font = "12px system-ui";
        ctx.fillStyle = "#6b7280";
        ctx.fillText("Días", startX - 40, 20);
        for (let i = 0; i <= maxX; i++) {
          const x = startX + i * scale;
          ctx.fillStyle = "#e5e7eb";
          ctx.fillRect(x, 20, 1, h - 30);
          ctx.fillStyle = "#6b7280";
          ctx.fillText(i, x - 5, 18);
        }
        for (let i = 0; i < r.tabla.length; i++) {
          const t = r.tabla[i];
          const y = 40 + i * 26;
          ctx.fillStyle = "#374151";
          ctx.fillText(t.actividad, 10, y + 8);
          const color = t.critica ? "#dc2626" : "#2563eb";
          ctx.fillStyle = color;
          ctx.fillRect(startX + t.ES * scale, y + 10, (t.EF - t.ES) * scale, 14);
        }
      }
    } catch (e) {
      (m === "avanzado" ? msgZad : msg).textContent = "Error: " + e.message;
    }
  };

  window.app.limpiarPlanificador = function () {
    $("tareas-basico").value = "A,3,\nB,4,A\nD,2,B\nF,3,D";
    $("fecha-inicio").value = new Date().toISOString().split("T")[0];
    $("actividades-avanzado").value = "A,1,2,4\nB,2,2,3\nC,3,1,3\nD,4,3,4";
    msg.textContent = "";
    msgZad.textContent = $("resumen-plan-basic").textContent = "";
    $("tabla-plan-basic").textContent = "—";
    $("tabla-plan-zad").textContent = "—";
    $("duracion-zad").textContent = "—";
    const ctx = $("gantt-basico").getContext("2d");
    ctx.clearRect(0, 0, $("gantt-basico").width, $("gantt-basico").height);
  };
})();
