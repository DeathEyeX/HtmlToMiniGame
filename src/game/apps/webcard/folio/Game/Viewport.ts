import { folioWindow as window } from '../host/Environment.js'
import { Events } from './Events.js'

export class Viewport
{
    declare domElement: any
    declare events: Events
    declare width: any
    declare height: any
    declare ratio: number
    declare pixelRatioPure: number
    declare pixelRatioMax: number
    declare pixelRatio: number

    constructor(domElement: any)
    {
        this.domElement = domElement

        this.events = new Events()
        
        this.measure()
        this.setResize()
    }

    measure()
    {
        const bounding = this.domElement.getBoundingClientRect()

        this.width = bounding.width
        this.height = bounding.height
        this.ratio = this.width / this.height

        this.pixelRatioPure = window.devicePixelRatio
        this.pixelRatioMax = 2
        this.pixelRatio = Math.min(this.pixelRatioPure, this.pixelRatioMax)
    }

    setResize()
    {
        const throttleDuration = 400
        let throttleTimeout: ReturnType<typeof setTimeout> | null = null
        window.addEventListener('resize', () =>
        {
            this.measure()
            this.events.trigger('change')

            if(throttleTimeout)
            {
                clearTimeout(throttleTimeout)
            }

            throttleTimeout = setTimeout(() =>
            {
                throttleTimeout = null
                this.events.trigger('throttleChange')
            }, throttleDuration)
        })
    }
}
