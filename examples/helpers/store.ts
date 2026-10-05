// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface Dependencies {}

let dependencyRegistry: Partial<Dependencies> = {}

export function clearDependencies(): void {
  dependencyRegistry = {}
}

export function getDependency<K extends keyof Dependencies>(name: K): Dependencies[K] {
  return dependencyRegistry[name]!
}

export function setDependency<K extends keyof Dependencies>(name: K, value: Dependencies[K]): void {
  dependencyRegistry[name] = value
}

export function makeState<State extends object>(defaultValue: State) {
  return (state: Partial<State> = {}): State => {
    return { ...defaultValue, ...state }
  }
}

export type Operation = () => void

export abstract class Feature<State, Action> {
  abstract update(store: Store<State, Action>, action: Action): Operation
}

type StateListener<State> = (oldState: State, newState: State) => void

export class Store<State, Action> {
  readonly #listeners: Array<StateListener<State>> = []
  #state: State

  get state(): State {
    return this.#state
  }

  constructor(initialState: State, private readonly feature: Feature<State, Action>) {
    this.#state = initialState
  }

  addStateListener(listener: StateListener<State>): void {
    this.#listeners.push(listener)
  }

  send(action: Action): void {
    const work = this.feature.update(this, action)
    work()
  }

  updateState(updater: (state: State) => State): void {
    const oldState = this.state
    this.#state = updater(oldState)

    for (const listener of this.#listeners) {
      listener(oldState, this.#state)
    }
  }
}
