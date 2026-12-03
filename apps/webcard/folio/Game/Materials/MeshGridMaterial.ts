import { Color, NodeMaterial } from 'three/webgpu'
import { clamp, smoothstep, If, color, Fn, uniform, vec3, vec4, positionWorld, positionLocal, normalWorld, mix, vec2, uv, step } from 'three/tsl'

const toMask = Fn(([ normal ]: [any]) =>
{
    const vecX = vec3(1, 0, 0)
    const vecY = vec3(0, 1, 0)
    const vecZ = vec3(0, 0, 1)

    const dotX = normal.dot(vecX).abs()
    const dotY = normal.dot(vecY).abs()
    const dotZ = normal.dot(vecZ).abs()

    const mask = vecX

    If(dotZ.greaterThan(dotX), () =>
    {
        mask.assign(vecZ)
    })
    If(dotY.greaterThan(dotX).and(dotY.greaterThan(dotZ)), () =>
    {
        mask.assign(vecY)
    })

    return mask
})

const toTriplanarUv = Fn(([ position, mask ]: [any, any]) =>
{
    const uvX = position.yz
    const uvY = position.xz
    const uvZ = position.xy

    let uv = uvX

    uv = mix(uv, uvY, mask.y)
    uv = mix(uv, uvZ, mask.z)

    return uv
})

const toGrid = Fn(([uv, scale, thickness, offset, cross]: [any, any, any, any, any]) =>
{
    const referenceUv = uv.div(scale).add(offset)
    const crossGrid = step(referenceUv.fract().sub(0.5).abs(), cross.oneMinus().mul(0.5))
    const crossMask = mix(crossGrid.x, 1, (crossGrid as any).y).oneMinus()
    const grid = step(referenceUv.sub(0.5).fract().sub(0.5).abs().mul(2), thickness).mul(crossMask)
    return mix(grid.x, 1, (grid as any).y)
})

const toAntialiasedGrid = Fn(([uv, scale, thickness, offset, cross, derivateMask]: [any, any, any, any, any, any]) =>
{
    // Based on https://bgolus.medium.com/the-best-darn-grid-shader-yet-727f9278b9d8
    const lineWidth = thickness
    const referenceUv = uv.div(scale).add(offset)
    const uvDeriv = referenceUv.fwidth().mul(derivateMask)
    const drawWidth = clamp(lineWidth, uvDeriv, 1);
    const lineAA = uvDeriv.mul(1.5).max(0.00001);

    const crossGrid = step(referenceUv.fract().sub(0.5).abs(), cross.oneMinus().mul(0.5))
    const crossMask = mix(crossGrid.x, 1, (crossGrid as any).y).oneMinus()

    const gridUV = referenceUv.fract().mul(2).sub(1).abs().oneMinus()
    let grid2 = smoothstep(drawWidth.sub(lineAA), drawWidth.add(lineAA), gridUV).oneMinus();
    grid2 = grid2.mul(clamp(lineWidth.div(drawWidth), 0, 1))
    grid2 = mix(grid2, lineWidth, clamp(uvDeriv.mul(2).sub(1), 0, 1)).mul(crossMask)
    return mix(grid2.x, 1, (grid2 as any).y)
})

class MeshGridMaterialLine
{
    declare color: import("three/webgpu").UniformNode<"color", Color>
    declare scale: import("three/webgpu").UniformNode<"float", number>
    declare thickness: import("three/webgpu").UniformNode<"float", number>
    declare cross: import("three/webgpu").UniformNode<"float", number>
    declare offset: import("three/webgpu").UniformNode<"vec2", import("three").Vector2>

    constructor(_color = 0xffffff, scale = 1, thickness = 0.05, cross = 1, offset = vec2(0))
    {
        this.color = uniform(color(_color))
        this.scale = uniform(scale)
        this.thickness = uniform(thickness)
        this.cross = uniform(cross)
        this.offset = uniform(offset)
    }
}

class MeshGridMaterial extends NodeMaterial
{
    declare normals: boolean
    declare isMeshGridMaterial: boolean
    declare testNode: any
    declare scaleNode: import("three/webgpu").UniformNode<"float", number>
    declare reference: string
    declare antialiased: boolean
    declare color: Color
    declare lines: MeshGridMaterialLine[]
    declare outputNode: import("three/webgpu").JoinNode<"vec4">

    constructor(parameters: any)
    {
        super()
        
        this.normals = false;
        this.lights = false;
        this.isMeshGridMaterial = true;
        this.testNode = null;

        this.scaleNode = uniform(1)

        this.reference = 'uv'
        this.antialiased = true
        this.color = new Color(0x000000)
        this.lines = [
            new MeshGridMaterialLine()
        ]

        this.setValues(parameters)

        const mask = toMask(normalWorld)
        const maskDerivate = mask.fwidth().length().oneMinus().clamp(0, 1)

        let uvReference = uv()
        if(this.reference === 'worldTriplanar')
            uvReference = toTriplanarUv(positionWorld, mask)
        else if(this.reference === 'worldX')
            uvReference = (positionWorld.yz as any)
        else if(this.reference === 'worldY')
            uvReference = (positionWorld.xz as any)
        else if(this.reference === 'worldZ')
            uvReference = (positionWorld.xy as any)
        else if(this.reference === 'localTriplanar')
            uvReference = toTriplanarUv(positionLocal, mask)
        else if(this.reference === 'localX')
            uvReference = (positionLocal.yz as any)
        else if(this.reference === 'localY')
            uvReference = (positionLocal.xz as any)
        else if(this.reference === 'localZ')
            uvReference = (positionLocal.xy as any)

        let gridColor = uniform(this.color)

        for(const line of this.lines)
        {
            const grid = this.antialiased ? 
                toAntialiasedGrid(uvReference, line.scale.mul(this.scaleNode), line.thickness, line.offset, line.cross, maskDerivate) :
                toGrid(uvReference, line.scale.mul(this.scaleNode), line.thickness, line.offset, line.cross)
            
            gridColor = (mix(
                gridColor,
                line.color,
                grid
            ) as any)
        }

        this.outputNode = vec4(gridColor, 1)
    }

    get scale()
    {
        return this.scaleNode.value
    }

    set scale(value: any)
    {
        this.scaleNode.value = value
    }

}

export default MeshGridMaterial
export { MeshGridMaterialLine, toMask, toTriplanarUv, toAntialiasedGrid }
