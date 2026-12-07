import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { FontsProvider } from './context/FontsContext.jsx'
import { SettingsProvider } from './context/SettingsContext.jsx'
import { installTypeAssist } from './utils/typeAssist.js'
import './styles/theme.css'
import './styles/base.css'
import './styles/pages.css'
import './styles/schedule.css'
import './styles/names.css'

installTypeAssist()
ReactDOM.createRoot(document.getElementById('root')).render(
  <SettingsProvider><FontsProvider><App /></FontsProvider></SettingsProvider>
)
