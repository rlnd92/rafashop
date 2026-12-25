// storage.js
// Envoltorio de localStorage: guarda y lee JSON sin romper la página si el
// navegador bloquea el almacenamiento (modo privado, cuota llena…).

export const saveData = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (error) {
    console.error("Error guardando en localStorage:", error)
  }
}

export const getData = (key) => {
  try {
    const item = localStorage.getItem(key)
    return item ? JSON.parse(item) : null
  } catch (error) {
    console.error("Error leyendo localStorage:", error)
    return null
  }
}

export const removeData = (key) => {
  try {
    localStorage.removeItem(key)
  } catch (error) {
    console.error("Error borrando de localStorage:", error)
  }
}
