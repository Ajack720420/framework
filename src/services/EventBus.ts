export type EventHandler<TEvent> = (event: TEvent) => void;

export class EventBus<TEvent extends { type: string }> {
  private readonly handlers = new Map<TEvent["type"], Set<EventHandler<TEvent>>>();

  public on(type: TEvent["type"], handler: EventHandler<TEvent>): () => void {
    const set = this.handlers.get(type) ?? new Set<EventHandler<TEvent>>();
    set.add(handler);
    this.handlers.set(type, set);
    return () => this.off(type, handler);
  }

  public off(type: TEvent["type"], handler: EventHandler<TEvent>): void {
    const set = this.handlers.get(type);
    if (!set) {
      return;
    }

    set.delete(handler);
    if (set.size === 0) {
      this.handlers.delete(type);
    }
  }

  public emit(event: TEvent): void {
    const set = this.handlers.get(event.type);
    if (!set) {
      return;
    }

    for (const handler of set) {
      handler(event);
    }
  }
}
