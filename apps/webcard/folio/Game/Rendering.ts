import { folioDocument as document, folioLocation as location } from '../host/Environment.js'
import * as THREE from 'three/webgpu'
import { pass, mrt, output, emissive, renderOutput, vec4 } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { Game } from './Game.js'
import { cheapDOF } from './Passes/cheapDOF.js'
import type { Inspector } from 'three/addons/inspector/Inspector.js'
import { createGameLoop } from '../../../../src/framework/runtime/createGameLoop'
import { supportsWebGL2ShadowCompare } from '../../../../src/framework/rendering/webgl2/createWebGL2Renderer'
import { reportStartupError } from '../../../../src/game/common/ui/reportStartupError'

export class Rendering
{
    declare game: Game
    declare debugPanel: any
    declare renderer: THREE.WebGPURenderer
    declare postProcessing: THREE.RenderPipeline
    declare bloomPass: ReturnType<typeof bloom>
    declare cheapDOFPass: ReturnType<typeof cheapDOF>
    declare stats: Record<string, any>

    constructor()
    {
        this.game = Game.getInstance()

        if(this.game.debug.active)
        {
            this.debugPanel = (this.game.debug.panel as any).addFolder({
                title: '📸 Rendering',
                expanded: false,
            })
        }
    }

    start()
    {
        this.setStats()

        this.game.ticker.events.on('tick', () =>
        {
            this.render()
        }, 998)

        this.game.viewport.events.on('change', () =>
        {
            this.resize()
        })
    }

    async setRenderer(createInspector?: () => Promise<Inspector>)
    {
        const context = this.game.host?.context
        const useVarianceShadows = context !== undefined && !supportsWebGL2ShadowCompare(context)
        this.renderer = new THREE.WebGPURenderer({
            canvas: this.game.canvasElement,
            powerPreference: 'high-performance',
            forceWebGL: Boolean(this.game.host),
            context,
            antialias: this.game.viewport.pixelRatio < 2
        })
        this.renderer.setSize(this.game.viewport.width, this.game.viewport.height, !this.game.host)
        this.renderer.setPixelRatio(this.game.viewport.pixelRatio)
        this.renderer.sortObjects = false

        this.renderer.domElement.classList?.add('experience')
        this.renderer.shadowMap.enabled = true
        if(useVarianceShadows)
        {
            // VSM samples depth as ordinary texture data. Failed PCF samples would darken the entire scene.
            this.renderer.shadowMap.type = THREE.VSMShadowMap
        }
        if(context)
            console.log('[Folio] Shadow map', useVarianceShadows ? 'VSM' : 'PCF')
        this.renderer.setOpaqueSort((a: any, b: any) =>
        {
            return a.renderOrder - b.renderOrder
        })
        this.renderer.setTransparentSort((a: any, b: any) =>
        {
            return a.renderOrder - b.renderOrder
        })

        if(createInspector)
        {
            this.renderer.inspector = await createInspector()
        }

        await this.renderer.init()
        const loop = createGameLoop(
            this.renderer,
            elapsedTime => this.game.ticker.update(elapsedTime),
            this.game.host ? error => reportStartupError('[Folio]', '海岸作品集运行中断', error) : undefined
        )
        if(this.game.host)
        {
            this.game.host.listenVisibility(loop.start, loop.stop)
            loop.start()
        }
        else
        {
            document.addEventListener('visibilitychange', () => {
                if(document.hidden) loop.stop()
                else loop.start()
            })
            if(!document.hidden) loop.start()
        }
        return this.renderer
    }

    setPostprocessing()
    {
        this.postProcessing = new THREE.RenderPipeline(this.renderer)

        const scenePass = pass(this.game.scene, this.game.view.camera)
        const scenePassColor = scenePass.getTextureNode('output')

        this.bloomPass = bloom(scenePassColor)
        this.bloomPass.threshold.value = 1
        this.bloomPass.strength.value = 0.25
        this.bloomPass.smoothWidth.value = 1

        this.cheapDOFPass = cheapDOF(renderOutput(scenePass))

        // Quality
        const qualityChange = (level: any) =>
        {
            // Bloom's composite samples all five levels even at reduced resolution.
            this.bloomPass.setResolutionScale(level === 0 ? 0.5 : 0.35)
            if(level === 0)
            {
                this.postProcessing.outputNode = (this.cheapDOFPass as any).add(this.bloomPass)
            }
            else if(level === 1)
            {
                this.postProcessing.outputNode = scenePassColor.add(this.bloomPass)
            }

            this.postProcessing.needsUpdate = true
        }
        qualityChange(this.game.quality.level)
        this.game.quality.events.on('change', qualityChange)

        // Debug
        if(this.game.debug.active)
        {
            const bloomPanel = this.debugPanel.addFolder({
                title: 'bloom',
                expanded: false,
            })

            bloomPanel.addBinding(this.bloomPass.threshold, 'value', { label: 'threshold', min: 0, max: 2, step: 0.01 })
            bloomPanel.addBinding(this.bloomPass.strength, 'value', { label: 'strength', min: 0, max: 3, step: 0.01 })
            bloomPanel.addBinding(this.bloomPass.radius, 'value', { label: 'radius', min: 0, max: 1, step: 0.01 })
            bloomPanel.addBinding(this.bloomPass.smoothWidth, 'value', { label: 'smoothWidth', min: 0, max: 1, step: 0.01 })

            const blurPanel = this.debugPanel.addFolder({
                title: 'blur',
                expanded: true,
            })

            blurPanel.addBinding(this.cheapDOFPass.start, 'value', { label: 'start', min: 0, max: 0.5, step: 0.001 })
            blurPanel.addBinding(this.cheapDOFPass.end, 'value', { label: 'end', min: 0, max: 0.5, step: 0.001 })
            // blurPanel.addBinding(this.cheapDOFPass.size, 'value', { label: 'size', min: 1, max: 5, step: 1 })
            // blurPanel.addBinding(this.cheapDOFPass.separation, 'value', { label: 'separation', min: 0, max: 5, step: 0.001 })
            blurPanel.addBinding(this.cheapDOFPass.repeats, 'value', { label: 'repeats', min: 1, max: 100, step: 1 })
            blurPanel.addBinding(this.cheapDOFPass.amount, 'value', { label: 'amount', min: 0, max: 0.02, step: 0.0001 })
        }
    }

    setStats()
    {
        if(!location.hash.match(/stats/i))
            return
            
        this.stats = {}
        this.stats.feed = {}
        this.stats.update = () =>
        {
            this.stats.feed.drawCalls = this.renderer.info.render.drawCalls.toLocaleString()
            this.stats.feed.triangles = this.renderer.info.render.triangles.toLocaleString()
            this.stats.feed.geometries = this.renderer.info.memory.geometries.toLocaleString()
            this.stats.feed.textures = this.renderer.info.memory.textures.toLocaleString()
        }

        this.stats.update()

        // Debug
        if(this.game.debug.active)
        {
             const debugPanel = this.debugPanel.addFolder({
                title: 'Stats',
                expanded: true,
            })

            for(const feedName in this.stats.feed)
            {
                debugPanel.addBinding(this.stats.feed, feedName, { readonly: true })
            }
        }
    }

    resize()
    {
        this.renderer.setSize(this.game.viewport.width, this.game.viewport.height, !this.game.host)
        this.renderer.setPixelRatio(this.game.viewport.pixelRatio)
    }

    render()
    {
        // this.renderer.render(this.game.scene, this.game.view.camera)
        this.postProcessing.render()
        this.game.host?.renderOverlay?.()

        if(this.stats)
            this.stats.update()

        if((this.game as any).monitoring?.stats)
        {
            this.game.rendering.renderer.resolveTimestampsAsync(THREE.TimestampQuery.RENDER)
            ;(this.game as any).monitoring.stats.update()
        }
    }
}
