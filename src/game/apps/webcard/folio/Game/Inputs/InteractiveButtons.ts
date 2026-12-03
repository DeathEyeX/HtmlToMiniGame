import { folioDocument as document } from '../../host/Environment.js'
import { Events } from '../Events.js'

export class InteractiveButtons
{
    declare events: Events
    declare active: boolean
    declare element: HTMLElement
    declare overlay: HTMLElement
    declare list: Set<any>
    declare items: Map<any, any>

    constructor()
    {
        this.events = new Events()
        this.active = false
        this.element = document.querySelector<HTMLElement>('.js-touch-buttons')!
        this.overlay = this.element.querySelector<HTMLElement>('.js-overlay')!
        this.list = new Set()

        this.setItems()
    }

    setItems()
    {
        this.items = new Map()
        const buttons = this.element.querySelectorAll<HTMLElement>('.js-button')

        for(const button of buttons)
        {
            const item = {
                name: button.dataset.name,
                visible: false,
                element: button
            }
            
            this.items.set(item.name, item)

            item.element.addEventListener('click', () =>
            {
                this.events.trigger('click', [ item.name ])
                this.events.trigger((item.name as any))
            })
        }
    }

    updateItems()
    {
        let visibleCount = 0

        this.items.forEach((item: any) =>
        {
            if(this.list.has(item.name))
            {
                if(!item.visible)
                {
                    item.visible = true 
                    item.element.classList.add('is-visible')
                }

                visibleCount++
            }
            else
            {
                if(item.visible)
                {
                    item.visible = false 
                    item.element.classList.remove('is-visible')
                }
            }
        })

        if(visibleCount)
        {
            this.overlay.classList.add('is-visible')
        }
        else
        {
            this.overlay.classList.remove('is-visible')
        }
    }

    addItems(list = [])
    {
        for(const itemName of list)
            this.list.add(itemName)

        this.updateItems()
    }

    removeItems(list = [])
    {
        for(const itemName of list)
            this.list.delete(itemName)

        this.updateItems()
    }

    clearItems()
    {
        this.list.clear()

        this.updateItems()
    }

    activate()
    {
        if(this.active)
            return

        this.active = true
        this.element.classList.add('is-active')
    }

    deactivate()
    {
        if(!this.active)
            return

        this.active = false
        this.element.classList.remove('is-active')
    }
}