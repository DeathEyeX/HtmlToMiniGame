import { Game } from '../../Game.js'
import { AltarArea } from './AltarArea.js'
import { CookieArea } from './CookieArea.js'
import { LandingArea } from './LandingArea.js'
import { ProjectsArea } from './ProjectsArea.js'
import { LabArea } from './LabArea.js'
import { CareerArea } from './CareerArea.js'
import { SocialArea } from './SocialArea.js'
import { ToiletArea } from './ToiletArea.js'
import { BowlingArea } from './BowlingArea.js'
import { CircuitArea } from './CircuitArea.js'
import { BehindTheSceneArea } from './BehindTheSceneArea.js'
import { AchievementsArea } from './AchievementsArea.js'
import { TimeMachineArea } from './TimeMachineArea.js'
import { EasterArea } from './EasterArea.js'

const areaTypes = {
    achievements: AchievementsArea, altar: AltarArea, behindTheScene: BehindTheSceneArea, bowling: BowlingArea,
    career: CareerArea, circuit: CircuitArea, cookie: CookieArea, lab: LabArea, landing: LandingArea,
    projects: ProjectsArea, social: SocialArea, toilet: ToiletArea, timeMachine: TimeMachineArea
}
type AreaName = keyof typeof areaTypes
type AreaInstances = { [Name in AreaName]?: InstanceType<(typeof areaTypes)[Name]> }

export interface Areas extends AreaInstances {}
export class Areas
{
    declare game: any

    constructor()
    {
        this.game = Game.getInstance()

        const model = [...this.game.resources.areasModel.scene.children]
        
        for(const child of model)
        {
            for(const [ name, AreaClass ] of Object.entries(areaTypes))
            {
                if(child.name.startsWith(name))
                    Object.assign(this, { [name]: new AreaClass(child) })
            }
        }

        // // Test how many areas are visible
        // this.game.ticker.events.on('tick', () =>
        // {
        //     let i = 0
        //     if(this.achievements.frustum.isIn)
        //         i++
        //     if(this.altar.frustum.isIn)
        //         i++
        //     if(this.behindTheScene.frustum.isIn)
        //         i++
        //     if(this.bowling.frustum.isIn)
        //         i++
        //     if(this.career.frustum.isIn)
        //         i++
        //     if(this.circuit.frustum.isIn)
        //         i++
        //     if(this.cookie.frustum.isIn)
        //         i++
        //     if(this.lab.frustum.isIn)
        //         i++
        //     if(this.landing.frustum.isIn)
        //         i++
        //     if(this.projects.frustum.isIn)
        //         i++
        //     if(this.social.frustum.isIn)
        //         i++
        //     if(this.toilet.frustum.isIn)
        //         i++

        //     console.log(i)
        // }, 6)
    }
}
