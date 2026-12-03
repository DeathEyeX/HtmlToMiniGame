import { folioDocument as document } from '../host/Environment.js'
import * as THREE from 'three/webgpu'

export class TextCanvas
{
    declare lines: any[]
    declare font: string
    declare width: number
    declare height: number
    declare horizontalAlign: string
    declare lineHeight: number
    declare canvas: HTMLCanvasElement
    declare context: CanvasRenderingContext2D
    declare texture: THREE.Texture<HTMLCanvasElement, THREE.TextureEventMap>

    constructor(
        fontFamily = 'Comic Sans',
        fontWeight = '400',
        fontSize = 10,
        width: any = null,
        height: any = null,
        density = 1,
        horizontalAlign = 'center',
        lineHeight = 1
    )
    {
        this.lines = []
        this.font = `${fontWeight} ${fontSize * density}px "${fontFamily}"`
        this.width = Math.ceil(width * density)
        this.height = Math.ceil(height * density)
        this.horizontalAlign = horizontalAlign
        this.lineHeight = lineHeight * density

        this.setCanvas()
        this.setTexture()
    }

    setCanvas()
    {
        this.canvas = document.createElement('canvas')
        this.canvas.width = this.width
        this.canvas.height = this.height

        this.context = this.canvas.getContext('2d')!
        this.context.font = this.font
    }

    setTexture()
    {
        this.texture = new THREE.Texture(this.canvas)
        this.texture.colorSpace = THREE.SRGBColorSpace
        this.texture.minFilter = THREE.NearestFilter
        this.texture.magFilter = THREE.NearestFilter
        this.texture.flipY = false
        this.texture.generateMipmaps = false
    }

    updateText(text: any)
    {
        this.lines = []

        if(typeof text === 'string')
            this.lines.push(text)
        else if(text instanceof Array)
            this.lines = text

        this.draw()
    }

    getMeasure()
    {
        const output: Record<string, any> = {}
        output.width = 0
        
        for(const line of this.lines)
        {
            const measure = this.context.measureText(line)

            if(measure.width > output.width)
                output.width = measure.width
        }

        return output
    }

    draw()
    {
        // Clear
        this.context.fillStyle = '#000000'
        this.context.fillRect(0, 0, this.width, this.height)

        this.context.textAlign = (this.horizontalAlign as any)
        this.context.textBaseline = 'middle'
        this.context.fillStyle = '#ffffff'

        let i = 0
        for(const line of this.lines)
        {
            // const y = this.height / (this.lines.length + 1) * (i + 1)
            const y = this.height / 2 + (i - (this.lines.length - 1) / 2) * this.lineHeight

            let x = null
            if(this.horizontalAlign === 'center')
                x = this.width / 2
            else if(this.horizontalAlign === 'left')
                x = 0
            else if(this.horizontalAlign === 'right')
                x = this.width

            this.context.fillText(line, (x as any), y)

            i++
        }

        this.texture.needsUpdate = true
    }
}
