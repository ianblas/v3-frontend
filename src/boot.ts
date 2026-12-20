import { startup } from './site/boarding'
import { mount } from 'svelte'
import './appearance'
import './surfaces.css'
import './style.css'
const target = document.getElementById('app')!
function ready() {
  target.replaceChildren()
  return { target }
}
// Keep the recovery surface outside replaceable routes.
const page =
  location.pathname.replace(/\/$/, '') === '/mods'
    ? import('./mods/ModPage.svelte').then(({ default: Library }) => mount(Library, ready()))
    : import('./mods/Router.svelte').then(({ default: Router }) => mount(Router, ready()))
page.catch((error) => {
  if (startup) startup.problem()
  else target.textContent = 'This page could not load. Reload to try again.'
  console.error(error)
})
