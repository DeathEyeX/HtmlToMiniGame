import './threejs-override.js'
import { Game } from './Game/Game.js'
import consoleLog from './data/consoleLog.js'
import { createBrowserDecoders } from './host/BrowserDecoders.js'
import { createBrowserAudio } from './host/BrowserAudio.js'

if(import.meta.env.VITE_LOG)
    console.log(
        ...consoleLog
    )

async function start()
{
    const game = new Game({
        loadPhysics: () => import('@dimforge/rapier3d'),
        decoders: createBrowserDecoders(() => Game.getInstance().rendering.renderer),
        audio: createBrowserAudio(),
        debugPanel: /debug/i.test(location.hash) ? await createDebugPanel() : undefined,
        createInspector: /inspector/i.test(location.hash)
            ? async () => new (await import('three/addons/inspector/Inspector.js')).Inspector()
            : undefined
    })
    if(import.meta.env.VITE_GAME_PUBLIC)
        Object.assign(window, { game })
    await game.ready
}

async function createDebugPanel()
{
    const [{ Pane }, essentials, camerakit] = await Promise.all([
        import('tweakpane'), import('@tweakpane/plugin-essentials'), import('@tweakpane/plugin-camerakit')
    ])
    const panel = new Pane()
    panel.registerPlugin(essentials)
    panel.registerPlugin(camerakit)
    return panel
}

void start().catch(error => {
    console.error('[Folio] 启动失败', error)
})
