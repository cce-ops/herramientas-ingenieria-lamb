/* Diseño de Producto — interactividad */
(function () {
  const $ = window.tools.$id;
  const post = window.tools.postJSON;
  const show = window.tools.showResult;

  window.app = window.app || {};

  window.app.sub = function (s) {
    for (const id of ["sub-pds", "sub-amfe", "sub-ishikawa", "sub-qfd"]) {
      document.getElementById(id).classList.add("hidden");
    }
    for (const id of ["tab-pds", "tab-amfe", "tab-ishikawa", "tab-qfd"]) {
      document.getElementById(id).classList.remove("active");
    }
    document.getElementById("sub-" + s).classList.remove("hidden");
    document.getElementById("tab-" + s).classList.add("active");
  };

  window.app.addFilaAMFE = function () {
    const tbody = $("filas-amfe");
    const tr = document.createElement("tr");
    tr.innerHTML = `<td><input placeholder="Componente"></td><td><input placeholder="Modo de fallo"></td><td><input type="number" value="5"></td><td><input type="number" value="3"></td><td><input type="number" value="4"></td></tr>`;
    tbody.appendChild(tr);
  };

  window.app.calcDiseno = async function (sub) {
    try {
      if (sub === "pds") {
        const texto = $("pds-texto").value;
        if (!texto.trim()) { show("res-pds", "Escribe algo primero."); return; }
        const r = await post("/tools/diseno/calcular", { sub: "pds", texto });
        let html = `<div><strong>Requisitos detectados (${r.total}):</strong></div><ul>`;
        for (const req of r.requisitos) html += `<li><strong>${req.id}</strong> (${req.tipo}): ${req.descripcion}</li>`;
        html += "</ul>";
        show("res-pds", html);
      } else if (sub === "amfe") {
        const filas = [];
        for (const tr of $("filas-amfe").querySelectorAll("tr")) {
          const inputs = tr.querySelectorAll("input");
          if (inputs.length === 5) {
            filas.push({ componente: inputs[0].value, modo_fallo: inputs[1].value, severidad: parseFloat(inputs[2].value) || 0, ocurrencia: parseFloat(inputs[3].value) || 0, deteccion: parseFloat(inputs[4].value) || 0 });
          }
        }
        if (filas.length === 0) { show("res-amfe", "Añade al menos una fila."); return; }
        const r = await post("/tools/diseno/calcular", { sub: "amfe", filas });
        let html = "<table><thead><tr><th>Componente</th><th>Modo fallo</th><th class='numa'>S</th><th class='numa'>O</th><th class='numa'>D</th><th class='numa'>NPR</th><th>Sugerencia</th></tr></thead><tbody>";
        for (const f of r.filas) {
          let cls = "";
          if (f.sugerencia_sistema.includes("🔴")) cls = "bad";
          else if (f.sugerencia_sistema.includes("🟠")) cls = "warn";
          html += `<tr><td>${f.componente}</td><td>${f.modo_fallo}</td><td class='numa'>${f.severidad}</td><td class='numa'>${f.ocurrencia}</td><td class='numa'>${f.deteccion}</td><td class='numa ${cls}'>${f.npr}</td><td>${f.sugerencia_sistema}</td></tr>`;
        }
        html += "</tbody></table>";
        show("res-amfe", html);
      } else if (sub === "ishikawa") {
        const problema = $("ishikawa-problema").value;
        if (!problema.trim()) { show("res-ishikawa", "Escribe el problema primero."); return; }
        const r = await post("/tools/diseno/calcular", { sub: "ishikawa", problema });
        let html = `<div><strong>Problema:</strong> ${r.problema}</div><div style="margin-top:8px"><strong>Categorías (rellena las causas):</strong></div><ul>`;
        for (const c of r.categorias) html += `<li><strong>${c.nombre}</strong>: ${c.causas.length ? c.causas.join(", ") : "—"}</li>`;
        html += "</ul>";
        show("res-ishikawa", html);
      } else if (sub === "qfd") {
        const reqRaw = $("qfd-requisitos").value;
        const tecRaw = $("qfd-tecnicas").value;
        const requisitos = [];
        const tecnicas = [];
        for (const line of reqRaw.split("\n")) {
          const p = line.split(",").map(s => s.trim());
          if (p.length >= 1) requisitos.push({ nombre: p[0], importancia: parseFloat(p[1]) || 1 });
        }
        for (const line of tecRaw.split("\n")) {
          if (line.trim()) tecnicas.push({ nombre: line.trim() });
        }
        if (requisitos.length === 0 || tecnicas.length === 0) { show("res-qfd", "Añade requisitos y técnicas."); return; }
        // Matriz identidad por defecto (requisito i relaciona con técnica i)
        const matriz = [];
        for (let i = 0; i < requisitos.length; i++) {
          const fila = [];
          for (let j = 0; j < tecnicas.length; j++) fila.push(i === j ? 9 : 0);
          matriz.push(fila);
        }
        const r = await post("/tools/diseno/calcular", { sub: "qfd", requisitos, tecnicas, matriz });
        let html = "<table><thead><tr><th>Requisito</th><th class='numa'>Imp.</th><th class='numa'>Puntuación absoluta</th></tr></thead><tbody>";
        for (const f of r.filas) {
          html += `<tr><td>${f.requisito}</td><td class='numa'>${f.importancia}</td><td class='numa'>${f.puntuacion_absoluta}</td></tr>`;
        }
        html += `<tr><td><strong>Total</strong></td><td class='numa'></td><td class='numa ok'><strong>${r.total}</strong></td></tr></tbody></table>`;
        show("res-qfd", html);
      }
    } catch (e) {
      const target = sub === "pds" ? $("res-pds") : sub === "amfe" ? $("res-amfe") : sub === "ishikawa" ? $("res-ishikawa") : $("res-qfd");
      target.textContent = "Error: " + e.message;
    }
  };
})();
