export default class ObservableMap extends Map
{
    declare callback: any

    constructor(callback: any)
    {
        super()
        this.callback = callback
    }

    set(key: any, value: any)
    {
        const result = super.set(key, value)
        this.callback({ type: "set", key, value })
        return result
    }

    delete(key: any)
    {
        const result = super.delete(key)
        this.callback({ type: "delete", key })
        return result
    }

    clear()
    {
        super.clear()
        this.callback({ type: "clear" })
    }
}
