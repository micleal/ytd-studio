import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { AboutWindow } from './components/AboutWindow'
import { PlayerWindow } from './components/PlayerWindow'
import { TrayPopover } from './components/TrayPopover'
import './globals.css'

const windowParam = new URLSearchParams(window.location.search).get('window')

function RootView() {
  if (windowParam === 'about') return <AboutWindow />
  if (windowParam === 'player') return <PlayerWindow />
  if (windowParam === 'tray') return <TrayPopover />
  return <App />
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RootView />
  </React.StrictMode>
)
