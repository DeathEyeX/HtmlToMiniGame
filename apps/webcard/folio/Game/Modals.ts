import { folioDocument as document } from '../host/Environment.js'
import { Events } from './Events.js'
import { Game } from './Game.js'
import { Tabs } from './Tabs.js'

export class Modals
{
    declare game: any
    declare state: number
    declare element: HTMLElement
    declare current: any
    declare pending: any
    declare default: { name: any; element: Element; isOpen: boolean; tabs: any; mainFocus: Element; events: Events; }
    declare events: Events
    declare items: Map<any, any>

    static OPEN = 1
    static OPENING = 2
    static CLOSED = 3
    static CLOSING = 4
    
    constructor()
    {
        this.game = Game.getInstance()
        this.state = Modals.CLOSED
        this.element = document.querySelector<HTMLElement>('.js-modals')!
        this.current = null
        this.pending = null
        this.default = (null as any)
        this.events = new Events()

        this.setClose()
        this.setItems()
        this.preopen()
        
        this.element.addEventListener('transitionend', () =>
        {
            this.onTransitionEnded()
        })
    }

    onTransitionEnded()
    {
        if(this.state === Modals.OPENING)
        {
            this.state = Modals.OPEN
            this.events.trigger('opened')
            this.current.events.trigger('opened')
        }
        else if(this.state === Modals.CLOSING)
        {
            this.state = Modals.CLOSED
            this.events.trigger('closed')
            this.current.events.trigger('closed')
            this.current.element.classList.remove('is-displayed')
            this.current = null
            
            // Pending => Open pending
            if(this.pending)
            {
                const pending = this.pending
                this.pending = null
                this.open(pending)
            }

            // No pending => Fully hide
            else
            {
                this.element.classList.remove('is-displayed')
            }
        }
    }

    setItems()
    {
        const elements = this.element.querySelectorAll<HTMLElement>('.js-modal')
        
        this.items = new Map()
        
        for(const element of elements)
        {
            const name = element.dataset.name

            const item = {
                name: name,
                element: element,
                isOpen: false,
                tabs: null,
                mainFocus: element.querySelector('.js-main-focus')!,
                events: new Events()
            }

            const tabsElement = element.querySelector('.js-tabs')!

            if(tabsElement)
                item.tabs = (new Tabs(tabsElement) as any)

            this.items.set(name, item)

            if(typeof element.dataset.default !== 'undefined')
                this.default = item
        }
    }

    setClose()
    {
        const closeElements = this.element.querySelectorAll<HTMLElement>('.js-close')

        for(const element of closeElements)
        {
            element.addEventListener('click', () =>
            {
                this.pending = null
                this.close()
            })
        }

        this.element.addEventListener('click', (event: any) =>
        {
            if(event.target === this.element)
                this.close()
        })
    }

    open(name: any)
    {
        const item = this.items.get(name)

        if(!item)
            return

        // Already visible => Set pending
        if(this.state === Modals.OPEN || this.state === Modals.OPENING)
        {
            if(item === this.current)
                return

            this.pending = name
            this.close()
        }
        // Already closing => Set (or change) pending
        else if(this.state === Modals.CLOSING)
        {
            this.pending = name
        }
        // Currently closed => Open immediately
        else if(this.state === Modals.CLOSED)
        {
            // Sound
            const sound = this.game.audio.groups.get('click')
            if(sound)
                sound.play(true)

            this.element.classList.add('is-displayed')
            item.element.classList.add('is-displayed')

            const show = () =>
            {
                if(this.current !== item || this.state !== Modals.OPENING)
                    return
                this.element.classList.add('is-visible')
                item.tabs?.resize?.()
                if(!this.game.host)
                    item.mainFocus?.focus()
            }

            this.state = Modals.OPENING
            this.current = item
            this.game.inputs.filters.clear()
            this.game.inputs.filters.add('modal')

            item.isOpen = true
            this.events.trigger('open')
            item.events.trigger('open')

            // The canvas host projects the logical DOM without CSS transitions.
            if(this.game.host)
            {
                show()
                this.onTransitionEnded()
            }
            else
                requestAnimationFrame(() => requestAnimationFrame(show))
        }
    }

    close()
    {
        if(this.state === Modals.CLOSING || this.state === Modals.CLOSED)
            return

        // Sound
        const sound = this.game.audio.groups.get('click')
        if(sound)
            sound.play(false)

        this.element.classList.remove('is-visible')

        this.state = Modals.CLOSING
        this.current.isOpen = false
        this.events.trigger('close')
        this.current.events.trigger('close')
        if(this.game.host)
            this.onTransitionEnded()
    }

    preopen()
    {
        if(this.game.debug.active)
            return

        this.items.forEach((item: any) => 
        {
            // Is preopened
            if(typeof item.element.dataset.preopen !== 'undefined')
            {
                this.open(item.name)               
            }
        })
    }
}
