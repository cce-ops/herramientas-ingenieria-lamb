/* Viabilidad — interactividad */
(function () {
  const $ = window.tools.$id;
  const post = window.tools.postJSON;
  const show = window.tools.showResult;

  const msg = $("msgViab");
  const kpis = $("kpisViab");
  const tabla = $("tablaViab");

  window.app = window.app || {};
  window.app.calcViabilidad = async function () {
    try {
      msg.textContent = "Calculando…";
      kpis.innerHTML = "";
      tabla.textContent = "—";

      const inversion = parseFloat($("inv-inicial").value) || 0;
      const tasa = parseFloat($("tasa").value) || 0;
      const raw = $("flujos").value;
      const flujos = raw.split(",").map(s => parseFloat(s.trim())).filter(x => !isNaN(x));

      if (flujos.length === 0) {
        msg.textContent = "Introduce al menos un flujo de caja.";
        return;
      }

      const r = await post("/tools/viabilidad/calcular", {
        inversion_inicial: inversion,
        tasa_descuento: tasa,
        flujos: flujos,
      });

      msg.textContent = "";
      kpis.innerHTML = `
        <div class="kpi"><div class="v">${r.van != null ? r.van.toLocaleString("es-ES", {minimumFractionDigits:2}) : "—"} €</div><div class="l">VAN</div></div>
        <div class="kpi"><div class="v">${r.tir != null ? r.tir.toLocaleString("es-ES", {minimumFractionDigits:1, maximumFractionDigits:1}) : "—"} %</div><div class="l">TIR</div></div>
        <div class="kpi"><div class="v">${r.payback != null ? r.payback.toLocaleString("es-ES", {minimumFractionDigits:2}) : "—"} años</div><div class="l">Payback</div></div>
        <div class="kpi"><div class="v">${r.inversion_inicial.toLocaleString("es-ES", {minimumFractionDigits:2})} €</div><div class="l">Inversión inicial</div></div>
      `;

      let html = "<table><thead><tr><th class='numa'>Periodo</th><th class='numa'>Flujo</th><th class='numa'>Factor desc.</th><th class='numa'>Flujo desc.</th><th class='numa'>Acumulado</th></tr></thead><tbody>";
      for (const f of r.tabla) {
        html += `<tr><td class='numa'>${f.periodo}</td><td class='numa'>${f.flujo.toLocaleString("es-ES",{minimumFractionDigits:2})}</td><td class='numa'>${f.factor_descuento}</td><td class='numa'>${f.flujo_descontado.toLocaleString("es-ES",{minimumFractionDigits:2})}</td><td class='numa'>${f.acumulado.toLocaleString("es-ES",{minimumFractionDigits:2})}</td></tr>`;
      }
      html += "</tbody></table>";
      show("tablaViab", html);
    } catch (e) {
      msg.textContent = "Error: " + e.message;
    }
  };

  window.app.limpiar = function () {
    $("inv-inicial").value = "50000";
    $("tasa").value = "5";
    $("flujos").value = "12000, 12000, 12000, 12000, 12000, 12000, 12000, 12000, 12000, 12000";
    msg.textContent = "";
    kpis.innerHTML = "";
    tabla.textContent = "—";
  };
})();
