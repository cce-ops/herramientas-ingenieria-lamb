/* Diseño de Producto — interactividad (PDS, AMFE, Ishikawa, QFD) */
(function () {
  var $ = function (id) { return document.getElementById(id); };

  window.app = window.app || {};

  // Estado QFD
  window.app.qfdComos = ["Requisito 1", "Requisito 2"];

  // ---------- Pestañas ----------
  window.app.sub = function (s) {
    ["sub-pds", "sub-amfe", "sub-ishikawa", "sub-qfd"].forEach(function (id) {
      document.getElementById(id).classList.add("hidden");
    });
    ["tab-pds", "tab-amfe", "tab-ishikawa", "tab-qfd"].forEach(function (id) {
      document.getElementById(id).classList.remove("active");
    });
    document.getElementById("sub-" + s).classList.remove("hidden");
    document.getElementById("tab-" + s).classList.add("active");
  };

  // ---------- PDS ----------
  // (calcDiseno maneja PDS más abajo)

  // ---------- AMFE ----------
  window.app.addFilaAMFE = function () {
    var tbody = $("filas-amfe");
    var tr = document.createElement("tr");
    tr.innerHTML =
      '<td><input class="diseno-input" placeholder="Componente"></td>' +
      '<td><input class="diseno-input" placeholder="Modo de fallo"></td>' +
      '<td><input class="diseno-input" type="number" value="5"></td>' +
      '<td><input class="diseno-input" type="number" value="3"></td>' +
      '<td><input class="diseno-input" type="number" value="4"></td>';
    tbody.appendChild(tr);
  };

  // ---------- QFD ----------
  window.app.qfdAnadirComo = function () {
    var n = window.app.qfdComos.length + 1;
    window.app.qfdComos.push("CÓMO " + n);
    app.qfdRenderizarCabecera();
    app.qfdRenderizarMatriz();
  };

  window.app.qfdRenombrarComo = function () {
    var idx = window.app.qfdComos.length - 1;
    if (idx < 0) return;
    var nuevo = prompt("Nuevo nombre para la columna:", window.app.qfdComos[idx]);
    if (nuevo && nuevo.trim()) {
      window.app.qfdComos[idx] = nuevo.trim();
      app.qfdRenderizarCabecera();
    }
  };

  window.app.qfdEliminarComo = function () {
    if (window.app.qfdComos.length <= 1) {
      alert("Debe quedar al menos una columna CÓMO.");
      return;
    }
    window.app.qfdComos.pop();
    app.qfdRenderizarCabecera();
    app.qfdRenderizarMatriz();
  };

  window.app.qfdRenderizarCabecera = function () {
    var thead = $("qfd-matriz").querySelector("thead tr");
    // Mantener las dos primeras columnas (QUÉ, Importancia)
    while (thead.children.length > 2) thead.removeChild(thead.lastChild);
    window.app.qfdComos.forEach(function (como, i) {
      var th = document.createElement("th");
      th.textContent = "CÓMO: " + como;
      th.style.cssText = "text-align:center;padding:6px;border-bottom:2px solid #1f6f53;";
      thead.appendChild(th);
    });
  };

  window.app.qfdRenderizarMatriz = function () {
    var tbody = $("qfd-matriz-body");
    tbody.innerHTML = "";
    // Dos filas de ejemplo
    var filas = [
      { nombre: "Fácil de limpiar", importancia: 5 },
      { nombre: "Ligero", importancia: 8 }
    ];
    filas.forEach(function (f) {
      var tr = document.createElement("tr");
      var td1 = document.createElement("td");
      td1.style.cssText = "padding:5px 6px;border-bottom:1px solid #f3f4f6;font-weight:bold;";
      td1.textContent = f.nombre;
      var td2 = document.createElement("td");
      td2.style.cssText = "text-align:center;padding:5px 6px;border-bottom:1px solid #f3f4f6;";
      td2.textContent = f.importancia;
      tr.appendChild(td1); tr.appendChild(td2);
      window.app.qfdComos.forEach(function () {
        var td = document.createElement("td");
        td.style.cssText = "text-align:center;padding:5px 6px;border-bottom:1px solid #f3f4f6;";
        td.textContent = "0";
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  };

  // ---------- Cálculo ----------
  window.app.calcDiseno = function (sub) {
    var target = sub === "pds" ? $("res-pds") :
                 sub === "amfe" ? $("res-amfe") :
                 sub === "ishikawa" ? $("res-ishikawa") : $("res-qfd");

    if (sub === "pds") {
      var texto = $("pds-texto").value;
      if (!texto.trim()) { target.innerHTML = '<div style="color:#f87171;">Escribe algo primero.</div>'; return; }

      fetch("/demo/diseno/calcular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub: "pds", texto: texto }),
      })
        .then(function (res) { return res.json(); })
        .then(function (r) {
          var html = '<div style="margin-bottom:10px;"><strong>Requisitos detectados (' + r.total + '):</strong></div><table class="diseno-table">' +
            '<thead><tr>' +
            '<th style="text-align:left;">ID</th>' +
            '<th style="text-align:left;">Tipo</th>' +
            '<th style="text-align:left;">Descripción</th>' +
            '</tr></thead><tbody>';
          (r.requisitos || []).forEach(function (req) {
            html += '<tr>' +
              '<td>' + req.id + '</td>' +
              '<td>' + req.tipo + '</td>' +
              '<td>' + req.descripcion + '</td>' +
              '</tr>';
          });
          html += '</tbody></table>';
          target.innerHTML = html;
        })
        .catch(function (e) { target.innerHTML = '<div style="color:#f87171;">Error: ' + e.message + '</div>'; });
    } else if (sub === "amfe") {
      var filas = [];
      $("filas-amfe").querySelectorAll("tr").forEach(function (tr) {
        var inputs = tr.querySelectorAll("input");
        if (inputs.length === 5) {
          filas.push({
            componente: inputs[0].value,
            modo_fallo: inputs[1].value,
            severidad: parseFloat(inputs[2].value) || 0,
            ocurrencia: parseFloat(inputs[3].value) || 0,
            deteccion: parseFloat(inputs[4].value) || 0,
          });
        }
      });
      if (filas.length === 0) { target.innerHTML = '<div style="color:#f87171;">Añade al menos una fila.</div>'; return; }

      fetch("/demo/diseno/calcular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub: "amfe", filas: filas }),
      })
        .then(function (res) { return res.json(); })
        .then(function (r) {
          var html = '<table class="diseno-table">' +
            '<thead><tr>' +
            '<th>Componente</th><th>Modo fallo</th><th>S</th><th>O</th><th>D</th><th>NPR</th><th>Sugerencia</th>' +
            '</tr></thead><tbody>';
          (r.filas || []).forEach(function (f) {
            var esUrgente = f.sugerencia_sistema && f.sugerencia_sistema.includes("🔴");
            var esMedia = f.sugerencia_sistema && f.sugerencia_sistema.includes("🟠");
            var cls = esUrgente ? "diseno-npr-urgente" : (esMedia ? "diseno-npr-media" : "diseno-npr-bajo");
            html += '<tr>' +
              '<td>' + f.componente + '</td>' +
              '<td>' + f.modo_fallo + '</td>' +
              '<td style="text-align:center">' + f.severidad + '</td>' +
              '<td style="text-align:center">' + f.ocurrencia + '</td>' +
              '<td style="text-align:center">' + f.deteccion + '</td>' +
              '<td style="text-align:center" class="' + cls + '">' + f.npr + '</td>' +
              '<td>' + f.sugerencia_sistema + '</td>' +
              '</tr>';
          });
          html += '</tbody></table>';
          target.innerHTML = html;
        })
        .catch(function (e) { target.innerHTML = '<div style="color:#f87171;">Error: ' + e.message + '</div>'; });
    } else if (sub === "ishikawa") {
      var categoria = $("ishikawa-categoria").value;
      var causa = $("ishikawa-causa").value;
      if (!causa.trim()) { target.innerHTML = '<div style="color:#f87171;">Escribe la causa primero.</div>'; return; }

      fetch("/demo/diseno/calcular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub: "ishikawa", problema: causa, categoria: categoria }),
      })
        .then(function (res) { return res.json(); })
        .then(function (r) {
          var html = '<div style="margin-bottom:10px;"><strong>Categoría:</strong> ' + (r.categoria || categoria) + '</div>' +
            '<div style="margin-bottom:10px;"><strong>Causa evaluada:</strong> ' + r.causa + '</div>' +
            '<div style="margin-top:8px"><strong>Resultado:</strong> ' + (r.resultado || "Causa registrada correctamente.") + '</div>';
          target.innerHTML = html;
        })
        .catch(function (e) { target.innerHTML = '<div style="color:#f87171;">Error: ' + e.message + '</div>'; });
    } else if (sub === "qfd") {
      // Construir matriz desde la tabla renderizada
      var requisitos = [];
      var tecnicas = window.app.qfdComos.map(function (c, i) { return { nombre: c }; });
      var filasTabla = $("qfd-matriz-body").querySelectorAll("tr");
      filasTabla.forEach(function (tr, i) {
        var celdas = tr.querySelectorAll("td");
        if (celdas.length >= 2) {
          requisitos.push({ nombre: celdas[0].textContent.trim(), importancia: parseFloat(celdas[1].textContent) || 1 });
        }
      });
      var matriz = [];
      filasTabla.forEach(function (tr) {
        var celdas = tr.querySelectorAll("td");
        var fila = [];
        for (var j = 2; j < celdas.length; j++) fila.push(parseFloat(celdas[j].textContent) || 0);
        matriz.push(fila);
      });

      if (requisitos.length === 0) { target.innerHTML = '<div style="color:#f87171;">Añade requisitos primero.</div>'; return; }

      fetch("/demo/diseno/calcular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub: "qfd", requisitos: requisitos, tecnicas: tecnicas, matriz: matriz }),
      })
        .then(function (res) { return res.json(); })
        .then(function (r) {
          var html = '<div style="margin-bottom:10px;"><strong>Resultados QFD:</strong></div><table class="diseno-table">' +
            '<thead><tr><th>Requisito</th><th>Importancia</th><th>Puntuación absoluta</th></tr></thead><tbody>';
          (r.filas || []).forEach(function (f) {
            html += '<tr><td>' + f.requisito + '</td><td style="text-align:center">' + f.importancia + '</td><td style="text-align:center">' + f.puntuacion_absoluta + '</td></tr>';
          });
          html += '<tr><td><strong>Total</strong></td><td style="text-align:center"></td><td style="text-align:center"><strong>' + r.total + '</strong></td></tr></tbody></table>';
          target.innerHTML = html;
        })
        .catch(function (e) { target.innerHTML = '<div style="color:#f87171;">Error: ' + e.message + '</div>'; });
    }
  };

  // Inicializar cabecera QFD al cargar
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { app.qfdRenderizarCabecera(); app.qfdRenderizarMatriz(); });
  } else {
    app.qfdRenderizarCabecera();
    app.qfdRenderizarMatriz();
  }
})();