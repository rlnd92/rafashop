// prendas.js
// Ilustración de cada prenda mientras no haya fotos reales. Se dibuja con el color de la
// prenda y lleva las franjas del águila del logo como detalle de marca.
// La clave es el id de la categoría (data.js). Las categorías que cree el encargado no
// tienen dibujo: ahí productArt (ui.js) usa el ícono de la categoría.

const NAVY = "#0A2E73", RED = "#ED1C24", WHITE = "#FFFFFF"

// Franjas curvas del cuello del águila, colocadas donde pida cada prenda
const franjas = (x, y, scale = 1) => `<g transform="translate(${x} ${y}) scale(${scale})" fill="var(--g2)" stroke="none">
  <path d="M0 0c9 10 12 22 11 36l-6-5C6 19 5 10 0 0z"/><path d="M10 0c10 9 15 21 16 35l-8-3C18 20 16 10 10 0z"/><path d="M21 0c11 8 18 18 21 31l-8 1C32 19 28 9 21 0z"/></g>`
const linea = (d) => `<path d="${d}" fill="none" stroke="var(--g3)" stroke-width="3"/>`

const TORSO = "M72 30 42 42 14 86l26 17 14-18v88h92V85l14 18 26-17-28-44-30-12c-8 18-48 18-56 0z"
const LARGA = "M70 34 42 46 18 150l24 7 16-62v80h84V95l16 62 24-7-24-104-28-12c-12 14-48 14-60 0z"
const PANTALON = "M62 22h76l14 158h-38L100 82 86 180H48z"

const DIBUJOS = {
  franelas: `<path d="${TORSO}"/>${linea("M66 33c10 24 58 24 68 0")}${franjas(80, 78)}`,
  chemises: `<path d="${TORSO}"/><path d="M72 30l28 22 28-22 8 14-26 20-10-10-10 10-26-20z" fill="var(--g2)"/>${linea("M100 54v38M54 160h92")}<circle cx="100" cy="72" r="2"/><circle cx="100" cy="84" r="2"/>`,
  camisas: `<path d="${LARGA}"/><path d="M74 32l26 20 26-20 8 14-24 18-10-10-10 10-24-18z" fill="var(--g2)"/>${linea("M100 54v121M112 92h18v20h-18z")}`,
  sudaderas: `<path d="${LARGA}"/><path d="M68 36c4-24 60-24 64 0-6 26-58 26-64 0z"/>${linea("M92 56v26M108 56v26M72 160l8-32h40l8 32z")}${franjas(82, 86, .85)}`,
  tops: `<path d="M68 26c0 22-4 34-16 44v62h96V70c-12-10-16-22-16-44h-12c-2 24-38 24-40 0z"/>${linea("M52 120h96")}${franjas(80, 74, .95)}`,
  pantalones: `<path d="${PANTALON}"/>${linea("M60 38h80M100 22v60M64 40c0 14-4 20-12 24M136 40c0 14 4 20 12 24")}`,
  monos: `<path d="M62 22h76l12 144h-32L100 84l-18 82H50z"/><path d="M50 166h33l-2 14H52zM117 166h33l-2 14h-29z" fill="var(--g2)"/>${linea("M60 36h80M94 36v18M106 36v18")}<path d="M66 40 58 164M134 40l8 124" fill="none" stroke="var(--g2)" stroke-width="6"/>`,
  shorts: `<path d="M56 46h88l18 92h-54l-8-38-8 38H38z"/>${linea("M54 62h92M100 46v54M94 62v16M106 62v16")}<path d="M62 66 48 136M138 66l14 70" fill="none" stroke="var(--g2)" stroke-width="7"/>`,
  leggings: `<path d="M66 22h68l4 60-12 98h-20l-6-92-6 92H74L62 82z"/>${linea("M65 42h70")}<path d="M70 60c-4 30 2 60 8 112M130 60c4 30-2 60-8 112" fill="none" stroke="var(--g2)" stroke-width="5"/>`,
  zapatos: `<path d="M22 78c14 8 26 4 34-10l22 6c14 24 36 36 78 42 18 3 24 12 24 26H20c-4-20-4-44 2-64z"/><path d="M18 140h164v12c0 6-4 8-10 8H28c-7 0-10-4-10-10z" fill="${WHITE}"/>${linea("M84 86l12-10M96 96l12-10M110 104l10-10")}${franjas(46, 98, 1)}`,
  medias: `<path d="M62 20h42v82l44 38c14 14 0 36-20 32-30-8-66-28-66-58z"/><path d="M62 32h42v10H62zM62 50h42v10H62z" fill="var(--g2)"/>`,
  gorras: `<path d="M32 118c0-86 124-92 130-6z"/><path d="M96 116c40-10 82 0 92 24-34-10-62-10-92-6z" fill="var(--g2)"/>${linea("M97 50c-12 20-16 42-14 66M97 50c18 14 28 36 30 60")}<circle cx="97" cy="49" r="5"/>`,
  relojes: `<path d="M78 16h44l6 44H72zM72 140h56l-6 44H78z"/><circle cx="100" cy="100" r="46"/><circle cx="100" cy="100" r="33" fill="${WHITE}"/><path d="M100 78v22l16 9" fill="none" stroke="${RED}"/>`,
  bolsos: `<path d="M52 82C52 10 148 10 148 82" fill="none"/><path d="M34 80h132v72c0 10-6 16-16 16H50c-10 0-16-6-16-16z"/>${linea("M34 102h132M92 102v12h16v-12")}${franjas(52, 120, .9)}`,
  cinturones: `<path d="M100 32c-50 0-80 26-80 58s30 58 80 58 80-26 80-58-30-58-80-58zm0 22c36 0 56 16 56 36s-20 36-56 36-56-16-56-36 20-36 56-36z" fill-rule="evenodd"/><path d="M78 116h44v42H78z" fill="${WHITE}"/><path d="M100 124v26" stroke="${RED}"/>`,
  joyeria: `<path d="M42 28c0 70 24 100 58 104 34-4 58-34 58-104" fill="none" stroke="${NAVY}" stroke-width="13"/><path d="M42 28c0 70 24 100 58 104 34-4 58-34 58-104" fill="none" stroke="var(--g1)" stroke-width="7" stroke-dasharray="9 4"/><path d="M100 128l8 17 19 2-14 13 4 19-17-9-17 9 4-19-14-13 19-2z"/>`,
  accesorios: `<path d="M22 84h66c4 40-12 52-32 52S20 122 22 84zM112 84h66c2 38-14 52-34 52s-36-12-32-52z"/>${linea("M88 92c8-8 16-8 24 0M22 84l-8-8M178 84l8-8")}`,
  conjuntos: `<g transform="translate(2 -6) scale(.62)"><path d="${LARGA}"/>${franjas(80, 80)}</g><g transform="translate(82 66) scale(.62)"><path d="${PANTALON}"/><path d="M66 40 58 172M134 40l8 132" fill="none" stroke="var(--g2)" stroke-width="7"/></g>`
}

export const hasGarment = (category) => category in DIBUJOS

// hex = color principal. El detalle es rojo, o blanco si la prenda ya es roja
export const garmentSVG = (category, hex) => {
  const detail = hex.toUpperCase() === RED ? WHITE : RED
  // Costuras blancas en telas oscuras, azul marino en las demás
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
  const seam = r * .3 + g * .59 + b * .11 < 70 ? WHITE : NAVY
  return `<svg class="art__garment" viewBox="0 0 200 200" style="--g1:${hex};--g2:${detail};--g3:${seam}" fill="var(--g1)" stroke="${NAVY}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${DIBUJOS[category]}</svg>`
}
