export function makeState<State extends object>(defaultValue: State) {
  return (state: Partial<State> = {}): State => {
    return { ...defaultValue, ...state }
  }
}

export abstract class Feature<State, Action> {
  abstract update(state: State, action: Action): State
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
    this.setState(this.feature.update(this.state, action))
  }

  private setState(state: State): void {
    const oldState = this.state
    this.#state = state

    for (const listener of this.#listeners) {
      listener(oldState, state)
    }
  }
}
