import { folioWindow as window } from '../../host/Environment.js'
import normalizeWheel from 'normalize-wheel'
import { Events } from '../Events.js'

export class Wheel
{
    declare events: Events

    constructor()
    {
        this.events = new Events()

        window.addEventListener('wheel', (_event: any) =>
        {
            const normalized = normalizeWheel(_event)

            this.events.trigger('roll', [ _event.shiftKey ? normalized.spinX : normalized.spinY ])
        }, { passive: true })
    }
}