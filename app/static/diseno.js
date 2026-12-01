/* Diseño de Producto — interactividad (demo) */
(function () {
  var $ = function (id) { return document.getElementById(id); };

  window.app = window.app || {};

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

  window.app.addFilaAMFE = function () {
    var tbody = $("filas-amfe");
    var tr = document.createElement("tr");
    tr.innerHTML =
      '<td><input placeholder="Componente"></td>' +
      '<td><input placeholder="Modo de fallo"></td>' +
      '<td><input type="number" value="5"></td>' +
      '<td><input type="number" value="3"></td>' +
      '<td><input type="number" value="4"></td>';
    tbody.appendChild(tr);
  };

  window.app.calcDiseno = function (sub) {
    var target = sub === "pds" ? $("res-pds") :
                 sub === "amfe" ? $("res-amfe") :
                 sub === "ishikawa" ? $("res-ishikawa") : $("res-qfd");

    if (sub === "pds") {
      var texto = $("pds-texto").value;
      if (!texto.trim()) { target.innerHTML = "Escribe algo primero."; return; }

      fetch("/demo/diseno/calcular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub: "pds", texto: texto }),
      })
        .then(function (res) { return res.json(); })
        .then(function (r) {
          var html = '<div style="margin-bottom:10px;"><strong>Requisitos detectados (' + r.total + '):</strong></div><table style="width:100%;border-collapse:collapse;font-size:12px;">' +
            '<thead><tr>' +
            '<th style="text-align:left;padding:6px;border-bottom:1px solid #e5e7eb;">ID</th>' +
            '<th style="text-align:left;padding:6px;border-bottom:1px solid #e5e7eb;">Tipo</th>' +
            '<th style="text-align:left;padding:6px;border-bottom:1px solid #e5e7eb;">Descripción</th>' +
            '</tr></thead><tbody>';
          (r.requisitos || []).forEach(function (req) {
            html += '<tr>' +
              '<td style="padding:5px 6px;border-bottom:1px solid #f3f4f6;">' + req.id + '</td>' +
              '<td style="padding:5px 6px;border-bottom:1px solid #f3f4f6;">' + req.tipo + '</td>' +
              '<td style="padding:5px 6px;border-bottom:1px solid #f3f4f6;">' + req.descripcion + '</td>' +
              '</tr>';
          });
          html += '</tbody></table>';
          target.innerHTML = html;
        })
        .catch(function (e) { target.textContent = "Error: " + e.message; });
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
      if (filas.length === 0) { target.innerHTML = "Añade al menos una fila."; return; }

      fetch("/demo/diseno/calcular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub: "amfe", filas: filas }),
      })
        .then(function (res) { return res.json(); })
        .then(function (r) {
          var html = '<table style="width:100%;border-collapse:collapse;font-size:12px;">' +
            '<thead><tr>' +
            '<th style="text-align:left;padding:6px;border-bottom:2px solid #1f6f53;">Componente</th>' +
            '<th style="text-align:left;padding:6px;border-bottom:2px solid #1f6f53;">Modo fallo</th>' +
            '<th style="text-align:right;padding:6px;border-bottom:2px solid #1f6f53;">S</th>' +
            '<th style="text-align:right;padding:6px;border-bottom:2px solid #1f6f53;">O</th>' +
            '<th style="text-align:right;padding:6px;border-bottom:2px solid #1f6f53;">D</th>' +
            '<th style="text-align:right;padding:6px;border-bottom:2px solid #1f6f53;">NPR</th>' +
            '<th style="text-align:left;padding:6px;border-bottom:2px solid #1f6f53;">Sugerencia</th>' +
            '</tr></thead><tbody>';
          (r.filas || []).forEach(function (f) {
            var esUrgente = f.sugerencia_sistema && f.sugerencia_sistema.includes("🔴");
            var esMedia = f.sugerencia_sistema && f.sugerencia_sistema.includes("🟠");
            var cls = esUrgente ? "bad" : (esMedia ? "warn" : "");
            html += '<tr>' +
              '<td style="padding:5px 6px;border-bottom:1px solid #f3f4f6;">' + f.componente + '</td>' +
              '<td style="padding:5px 6px;border-bottom:1px solid #f3f4f6;">' + f.modo_fallo + '</td>' +
              '<td style="text-align:right;padding:5px 6px;border-bottom:1px solid #f3f4f6;">' + f.severidad + '</td>' +
              '<td style="text-align:right;padding:5px 6px;border-bottom:1px solid #f3f4f6;">' + f.ocurrencia + '</td>' +
              '<td style="text-align:right;padding:5px 6px;border-bottom:1px solid #f3f4f6;">' + f.deteccion + '</td>' +
              '<td style="text-align:right;padding:5px 6px;border-bottom:1px solid #f3f4f6;font-weight:bold;color:' + (esUrgente ? "#991b1b" : esMedia ? "#92400e" : "#166534") + ';">' + f.npr + '</td>' +
              '<td style="padding:5px 6px;border-bottom:1px solid #f3f4f6;">' + f.sugerencia_sistema + '</td>' +
              '</tr>';
          });
          html += '</tbody></table>';
          target.innerHTML = html;
        })
        .catch(function (e) { target.textContent = "Error: " + e.message; });
    } else if (sub === "ishikawa") {
      var problema = $("ishikawa-problema").value;
      if (!problema.trim()) { target.innerHTML = "Escribe el problema primero."; return; }

      fetch("/demo/diseno/calcular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub: "ishikawa", problema: problema }),
      })
        .then(function (res) { return res.json(); })
        .then(function (r) {
          var html = '<div style="margin-bottom:10px;"><strong>Problema:</strong> ' + r.problema + '</div>' +
            '<div style="margin-top:8px"><strong>Categorías (rellena las causas):</strong></div>' +
            '<table style="width:100%;border-collapse:collapse;font-size:12px;">';
          (r.categorias || []).forEach(function (c) {
            html += '<tr>' +
              '<td style="padding:8px 6px;border-bottom:1px solid #f3f4f6;font-weight:bold;">' + c.nombre + '</td>' +
              '<td style="padding:8px 6px;border-bottom:1px solid #f3f4f6;">' + (c.causas && c.causas.length ? c.causas.join(", ") : "—") + '</td>' +
              '</tr>';
          });
          html += '</table>';
          target.innerHTML = html;
        })
        .catch(function (e) { target.textContent = "Error: " + e.message; });
    } else if (sub === "qfd") {
      var reqRaw = $("qfd-requisitos").value;
      var tecRaw = $("qfd-tecnicas").value;
      var requisitos = [];
      var tecnicas = [];
      reqRaw.split("\n").forEach(function (line) {
        var p = line.split(",").map(function (s) { return s.trim(); });
        if (p.length >= 1) { requisitos.push({ nombre: p[0], importancia: parseFloat(p[1]) || 1 }); }
      });
      tecRaw.split("\n").forEach(function (line) {
        if (line.trim()) { tecnicas.push({ nombre: line.trim() }); }
      });
      if (requisitos.length === 0 || tecnicas.length === 0) { target.innerHTML = "Añade requisitos y técnicas."; return; }

      var matriz = [];
      for (var i = 0; i < requisitos.length; i++) {
        var fila = [];
        for (var j = 0; j < tecnicas.length; j++) { fila.push(i === j ? 9 : 0); }
        matriz.push(fila);
      }

      fetch("/demo/diseno/calcular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub: "qfd", requisitos: requisitos, tecnicas: tecnicas, matriz: matriz }),
      })
        .then(function (res) { return res.json(); })
        .then(function (r) {
          var html = '<table style="width:100%;border-collapse:collapse;font-size:12px;">' +
            '<thead><tr>' +
            '<th style="text-align:left;padding:6px;border-bottom:2px solid #1f6f53;">Requisito</th>' +
            '<th style="text-align:right;padding:6px;border-bottom:2px solid #1f6f53;">Imp.</th>' +
            '<th style="text-align:right;padding:6px;border-bottom:2px solid #1f6f53;">Puntuación absoluta</th>' +
            '</tr></thead><tbody>';
          (r.filas || []).forEach(function (f) {
            html += '<tr>' +
              '<td style="padding:5px 6px;border-bottom:1px solid #f3f4f6;">' + f.requisito + '</td>' +
              '<td style="text-align:right;padding:5px 6px;border-bottom:1px solid #f3f4f6;">' + f.importancia + '</td>' +
              '<td style="text-align:right;padding:5px 6px;border-bottom:1px solid #f3f4f6;">' + f.puntuacion_absoluta + '</td>' +
              '</tr>';
          });
          html += '<tr><td style="padding:6px;border-top:2px solid #1f6f53;"><strong>Total</strong></td>' +
            '<td style="text-align:right;padding:6px;border-top:2px solid #1f6f53;"></td>' +
            '<td style="text-align:right;padding:6px;border-top:2px solid #1f6f53;"><strong>' + r.total + '</strong></td>' +
            '</tr></tbody></table>';
          target.innerHTML = html;
        })
        .catch(function (e) { target.textContent = "Error: " + e.message; });
    }
  };
})();
