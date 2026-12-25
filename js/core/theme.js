// theme.js
// Tema claro (por defecto) u oscuro. Lo usan el sitio y todos los paneles.
// Se guarda por navegador y se sincroniza entre pestañas abiertas.
// El botón de la demo permite mostrar ambos en la misma presentación.

const KEY = "rs-theme"

const read = () => {
  try { return localStorage.getItem(KEY) === "dark" ? "dark" : "light" } catch { return "light" }
}

export const getTheme = () => read()

export const applyTheme = (theme = read()) => {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#ffffff" : "#18181b")
  document.querySelectorAll("[data-theme-toggle]").forEach(button => {
    button.setAttribute("aria-pressed", String(theme === "light"))
    button.innerHTML = theme === "light" ? "🌙 <span>Modo oscuro</span>" : "☀️ <span>Modo claro</span>"
  })
}

export const setTheme = (theme) => {
  try { localStorage.setItem(KEY, theme) } catch { /* sin almacenamiento: solo esta pestaña */ }
  applyTheme(theme)
}

export const mountThemeToggle = (container) => {
  if (!container) return
  const button = document.createElement("button")
  button.type = "button"
  button.className = "theme-toggle"
  button.dataset.themeToggle = ""
  button.addEventListener("click", () => setTheme(read() === "light" ? "dark" : "light"))
  container.appendChild(button)
  applyTheme()
}

// Punto de entrada para cada página
export const initTheme = () => {
  applyTheme()
  window.addEventListener("storage", (e) => { if (e.key === KEY || e.key === null) applyTheme() })
}
