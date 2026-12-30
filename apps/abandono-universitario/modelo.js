// Réplica en JavaScript del modelo elegido (LightGBM) para estimar el riesgo de abandono en el navegador.
// Repite la preparación de src/caracteristicas.py (proporción de materias aprobadas, StandardScaler y one-hot) y
// recorre los mismos árboles. Los parámetros salen de src/exportar_app.py, que también verifica que coincide con Python.
(function (raiz) {
  function valorArbol(nodo, x) {
    while (Array.isArray(nodo)) nodo = x[nodo[0]] <= nodo[1] ? nodo[2] : nodo[3];
    return nodo;
  }

  // Devuelve la probabilidad de abandono (0 a 1)
  function riesgo(e, P) {
    const v = Object.assign({}, e, { tasa_aprobacion: e.materias_aprobadas / e.materias_inscritas });
    const num = P.numericas.map((c, i) => (v[c] - P.media[i]) / P.escala[i]);
    const carrera = P.carreras.includes(e.carrera) ? e.carrera : P.otras;
    const x = num.concat(P.carreras.map((c) => (c === carrera ? 1 : 0)));
    let z = 0;
    for (const a of P.arboles) z += valorArbol(a, x);
    return 1 / (1 + Math.exp(-z));
  }

  const api = { riesgo };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.ModeloAbandono = api;
})(this);
