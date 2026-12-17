/* Las cantidades de insumo llevan 3 decimales: se suman como milésimas enteras. */
export const aMilesimas = (valor) => Math.round(Number(valor) * 1000)
export const deMilesimas = (milesimas) => (milesimas / 1000).toFixed(3)
