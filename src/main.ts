import { mount } from 'svelte'
import '@fontsource-variable/instrument-sans/index.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import App from './App.svelte'

mount(App, { target: document.getElementById('app')! })
