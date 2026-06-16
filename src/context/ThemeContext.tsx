import { createContext, useContext, useEffect, type ReactNode } from 'react'

const ThemeContext = createContext({})

export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.add('dark')
  }, [])
  return <ThemeContext.Provider value={{}}>{children}</ThemeContext.Provider>
}

export function useTheme() { return useContext(ThemeContext) }
