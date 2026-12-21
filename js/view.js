/**
 * Camada de tela do app, em JavaScript puro: templates com `html`, componentes como funções e
 * estado com `useState`/`useEffect`. Sem dependências e sem build.
 *
 *   function Contador({ inicio = 0 }) {
 *     const [n, setN] = useState(inicio)
 *     return html`<button type="button" onClick=${() => setN(n + 1)}>${n}</button>`
 *   }
 *   render(html`<${Contador} inicio=${3} />`, document.getElementById('app'))
 *
 * No template:
 * - `atributo=${valor}` (valor inteiro, nunca misturado com texto) e `...${objeto}` para espalhar;
 * - `<${Componente} … />` e `<${Componente}>…</${Componente}>`;
 * - quebras de linha e recuos entre as tags são ignorados; para um espaço exato, `${' '}`;
 * - `false`, `null` e `undefined` não aparecem; listas pedem `key` quando a ordem pode mudar;
 * - `onChange` em campos dispara a cada alteração (evento `input`), não só ao sair do campo.
 *
 * Quando o estado muda, só o componente dono dele é refeito, e a página recebe só as diferenças:
 * foco, posição dos controles e animações são preservados.
 */

/* ===== Templates ===== */

/** Agrupa filhos sem criar elemento; útil para dar `key` a um grupo. */
export const Fragment = Symbol('Fragment')

const SLOT = '\0' // marca, no texto do template, o lugar de cada ${valor}
const templates = new WeakMap()

/** Template → um nó, ou uma lista quando há mais de um elemento na raiz. */
export function html(strings, ...values) {
  let nodes = templates.get(strings)
  if (!nodes) templates.set(strings, (nodes = parse(strings.join(SLOT))))
  const built = nodes.map((node) => build(node, values))
  return built.length === 1 ? built[0] : built
}

/** Lê o template uma vez só: árvore de `{ tag, attrs, children }`, textos e índices de valores. */
function parse(source) {
  let pos = 0
  let slot = 0
  const fail = (message) => {
    throw new SyntaxError(`Template: ${message} perto de “${source.slice(Math.max(0, pos - 40), pos + 40).replaceAll(SLOT, '${…}')}”`)
  }
  const match = (regex) => {
    regex.lastIndex = pos
    const found = regex.exec(source)
    if (found) pos = regex.lastIndex
    return found
  }

  const readAttrs = () => {
    const attrs = []
    for (;;) {
      match(/\s+/y)
      if (match(/\.\.\.\0/y)) {
        attrs.push({ spread: slot++ })
        continue
      }
      const name = match(/[^\s=>/\0]+/y)?.[0]
      if (!name) return attrs
      if (match(/=\0/y)) attrs.push({ name, slot: slot++ })
      else {
        const quoted = match(/="([^"\0]*)"/y)
        if (!quoted && source[pos] === '=') fail(`valor inválido em “${name}”`)
        attrs.push({ name, value: quoted ? quoted[1] : true })
      }
    }
  }

  const readChildren = (parent) => {
    const children = []
    for (;;) {
      if (pos >= source.length) {
        if (parent) fail('elemento sem fechamento')
        return children
      }
      if (match(/<!--[^]*?-->/y)) continue
      if (match(/<\/(\0|[\w-]+)\s*>/y)) {
        if (!parent) fail('fechamento sobrando')
        const closing = source.slice(0, pos).match(/<\/(\0|[\w-]+)\s*>$/)[1]
        if (closing === SLOT) slot++
        if ((closing === SLOT) !== (typeof parent.tag === 'object') || (closing !== SLOT && closing !== parent.tag)) fail('fechamento trocado')
        return children
      }
      if (match(/</y)) {
        const name = match(/\0|[\w-]+/y)?.[0]
        if (!name) fail('elemento sem nome')
        const node = { tag: name === SLOT ? { slot: slot++ } : name }
        node.attrs = readAttrs()
        if (match(/\/>/y)) node.children = []
        else if (match(/>/y)) node.children = readChildren(node)
        else fail('elemento mal formado')
        children.push(node)
        continue
      }
      if (match(/\0/y)) {
        children.push(slot++)
        continue
      }
      const text = cleanText(match(/[^<\0]+/y)[0])
      if (text) children.push(text)
    }
  }

  return readChildren(null)
}

/** Tira recuos e quebras de linha, mantendo os espaços que ficam dentro de uma mesma linha. */
function cleanText(text) {
  const lines = text.split('\n')
  return lines
    .map((line, i) => {
      let out = line
      if (i > 0) out = out.trimStart()
      if (i < lines.length - 1) out = out.trimEnd()
      return out
    })
    .filter(Boolean)
    .join(' ')
}

function build(node, values) {
  if (typeof node === 'string') return node
  if (typeof node === 'number') return values[node]
  const props = {}
  for (const attr of node.attrs) {
    if ('spread' in attr) Object.assign(props, values[attr.spread])
    else props[attr.name] = 'slot' in attr ? values[attr.slot] : attr.value
  }
  const children = node.children.map((child) => build(child, values))
  if (children.length) props.children = children.length === 1 ? children[0] : children
  return h(typeof node.tag === 'object' ? values[node.tag.slot] : node.tag, props)
}

/** Nó sem template, para quando a tag e os atributos vêm de dados (ex.: ícones). */
export function h(type, { key = null, ...props } = {}) {
  return { type, props, key }
}

/* ===== Estado ===== */

let current = null // componente sendo desenhado agora
let hookIndex = 0
let idCount = 0
const dirty = new Set() // componentes com estado novo, à espera de redesenho
let effects = []
let scheduled = false

/** Guarda do hook atual; `create` roda só na primeira vez. */
function hookState(create) {
  const { hooks } = current
  if (hookIndex === hooks.length) hooks.push(create())
  return hooks[hookIndex++]
}

const sameDeps = (a, b) => Boolean(a && b) && a.length === b.length && a.every((value, i) => Object.is(value, b[i]))

/** Estado do componente: `[valor, mudar]`. `mudar` aceita o valor novo ou uma função do anterior. */
export function useState(initial) {
  const owner = current
  const hook = hookState(() => {
    const state = { value: typeof initial === 'function' ? initial() : initial }
    state.set = (next) => {
      const value = typeof next === 'function' ? next(state.value) : next
      if (Object.is(value, state.value)) return
      state.value = value
      invalidate(owner)
    }
    return state
  })
  return [hook.value, hook.set]
}

/** Objeto `{ current }` que dura enquanto o componente existir; mudar não redesenha. */
export const useRef = (initial) => hookState(() => ({ current: initial }))

/** Valor calculado só quando `deps` muda. */
export function useMemo(create, deps) {
  const hook = hookState(() => ({}))
  if (!sameDeps(hook.deps, deps)) {
    hook.value = create()
    hook.deps = deps
  }
  return hook.value
}

/** A mesma função entre um desenho e outro, enquanto `deps` não mudar. */
export function useCallback(fn, deps) {
  const hook = hookState(() => ({}))
  if (!sameDeps(hook.deps, deps)) Object.assign(hook, { value: fn, deps })
  return hook.value
}

/** Id único, para ligar rótulos e campos. */
export const useId = () => hookState(() => `v${++idCount}`)

/** Roda depois que a tela é atualizada, quando `deps` muda. A função devolvida desfaz o efeito. */
export function useEffect(run, deps) {
  const hook = hookState(() => ({}))
  if (hook.started && sameDeps(hook.deps, deps)) return
  hook.started = true
  hook.deps = deps
  current.pending.push({ hook, run })
}

function invalidate(instance) {
  if (instance.removed) return
  if (instance === current) {
    instance.again = true // mudou o próprio estado durante o desenho: desenha de novo em seguida
    return
  }
  dirty.add(instance)
  if (scheduled) return
  scheduled = true
  queueMicrotask(flush)
}

function flush() {
  scheduled = false
  const hosts = new Set()
  // De cima para baixo: redesenhar um componente já atualiza (e tira da lista) os que estão dentro dele.
  for (const instance of [...dirty].sort((a, b) => a.depth - b.depth)) {
    if (instance.removed || !dirty.has(instance)) continue
    drawComponent(instance)
    let host = instance.parent
    while (!host.dom) host = host.parent
    hosts.add(host)
  }
  dirty.clear()
  hosts.forEach(placeChildren)
  runEffects()
}

/** Primeiro desfaz todos os efeitos que mudaram, depois roda os novos (de dentro para fora). */
function runEffects() {
  const ready = effects
  effects = []
  for (const { hook } of ready) hook.cleanup?.()
  for (const { hook, run } of ready) hook.cleanup = run() || undefined
}

/* ===== Página ===== */

/*
 * Cada nó desenhado tem uma instância { node, parent, depth, children, dom?, hooks? }.
 * `dom` só existe em textos e elementos; componentes e grupos mostram os filhos no elemento de cima.
 */

/** Desenha `node` dentro de `container`. */
export function render(node, container) {
  container.replaceChildren()
  const root = { node: h(container.localName), dom: container, parent: null, depth: 0, children: [], svg: false }
  reconcile(root, [node])
  placeChildren(root)
  runEffects()
}

const normalize = (node) => {
  if (node == null || typeof node === 'boolean') return null
  if (typeof node === 'number') return String(node)
  return Array.isArray(node) ? h(Fragment, { children: node }) : node
}

const typeOf = (node) => (node === null ? null : typeof node === 'string' ? 'texto' : node.type)
const slotOf = (node, i) => (node?.key != null ? `key:${node.key}` : i)
const childList = ({ children }) => (Array.isArray(children) ? children : [children])

/** Aproveita as instâncias que continuam (mesma posição ou `key` e mesmo tipo), cria e remove o resto. */
function reconcile(parent, nodes) {
  const old = new Map(parent.children.map((child, i) => [slotOf(child.node, i), child]))
  parent.children = nodes.map((raw, i) => {
    const node = normalize(raw)
    const slot = slotOf(node, i)
    const existing = old.get(slot)
    if (existing && typeOf(existing.node) === typeOf(node)) {
      old.delete(slot)
      update(existing, node)
      return existing
    }
    return create(node, parent)
  })
  old.forEach((child) => remove(child, true))
}

function create(node, parent) {
  const instance = { node, parent, depth: parent.depth + 1, children: [], svg: parent.svg }
  if (node === null) return instance
  if (typeof node === 'string') {
    instance.dom = document.createTextNode(node)
  } else if (node.type === Fragment) {
    reconcile(instance, childList(node.props))
  } else if (typeof node.type === 'function') {
    instance.hooks = []
    drawComponent(instance)
  } else {
    instance.svg = parent.svg || node.type === 'svg'
    instance.dom = instance.svg ? document.createElementNS('http://www.w3.org/2000/svg', node.type) : document.createElement(node.type)
    instances.set(instance.dom, instance)
    updateElement(instance, {})
  }
  return instance
}

function update(instance, node) {
  const previous = instance.node
  instance.node = node
  if (node === null) return
  if (typeof node === 'string') {
    if (node !== previous) instance.dom.data = node
  } else if (node.type === Fragment) reconcile(instance, childList(node.props))
  else if (typeof node.type === 'function') drawComponent(instance)
  else updateElement(instance, previous.props)
}

function drawComponent(instance) {
  const { type, props } = instance.node
  const outer = [current, hookIndex]
  let output
  do {
    instance.again = false
    instance.pending = []
    current = instance
    hookIndex = 0
    try {
      output = type(props)
    } finally {
      ;[current, hookIndex] = outer
    }
  } while (instance.again)
  dirty.delete(instance)
  reconcile(instance, [output])
  effects.push(...instance.pending)
}

function remove(instance, detach) {
  instance.removed = true
  if (instance.dom) {
    if (detach) instance.dom.remove()
    setRef(instance.node.props?.ref, null)
  }
  instance.children.forEach((child) => remove(child, detach && !instance.dom))
  instance.hooks?.forEach((hook) => hook.cleanup?.())
}

/** Põe os filhos na ordem certa dentro do elemento, sem mexer nos que já estão no lugar. */
function placeChildren(host) {
  let cursor = host.dom.firstChild
  const place = (instance) => {
    if (!instance.dom) instance.children.forEach(place)
    else if (instance.dom === cursor) cursor = cursor.nextSibling
    else host.dom.insertBefore(instance.dom, cursor)
  }
  host.children.forEach(place)
}

/* ===== Atributos e eventos ===== */

const instances = new WeakMap() // elemento → instância
const ALIASES = { className: 'class', htmlFor: 'for' }
const FORM_VALUES = ['checked', 'value']
const RESERVED = new Set(['children', 'ref', ...FORM_VALUES])

function updateElement(instance, previous) {
  const { dom, node } = instance
  const { props } = node
  for (const name of Object.keys({ ...previous, ...props })) {
    if (RESERVED.has(name) || previous[name] === props[name]) continue
    if (/^on[A-Z]/.test(name)) setListener(instance, name)
    else if (name === 'style') setStyle(dom, previous.style, props.style)
    else setAttribute(dom, ALIASES[name] ?? name, props[name])
  }
  reconcile(instance, childList(props))
  placeChildren(instance)
  setFormValues(instance) // por último: depende de type, min, max e das <option>
  if (previous.ref !== props.ref) {
    setRef(previous.ref, null)
    setRef(props.ref, dom)
  }
}

function setAttribute(dom, name, value) {
  // Em aria-* e data-*, `false` é um valor (“false”), não ausência.
  const isText = /^(aria|data)-/.test(name)
  if (value == null || (value === false && !isText)) dom.removeAttribute(name)
  else dom.setAttribute(name, value === true && !isText ? '' : String(value))
}

function setStyle(dom, previous = {}, next = {}) {
  for (const name of Object.keys({ ...previous, ...next })) {
    if (previous[name] === next[name]) continue
    if (next[name] == null) dom.style.removeProperty(name)
    else dom.style.setProperty(name, String(next[name]))
  }
}

function setRef(ref, value) {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

/** Um ouvinte por evento; ele chama sempre a função do último desenho. */
function setListener(instance, name) {
  const { dom } = instance
  const isField = name === 'onChange' && ['INPUT', 'SELECT', 'TEXTAREA'].includes(dom.tagName)
  instance.listening ??= new Set()
  if (instance.listening.has(name)) return
  instance.listening.add(name)
  dom.addEventListener(isField ? 'input' : name.slice(2).toLowerCase(), (event) => {
    instance.node.props[name]?.(event)
    if (isField) queueMicrotask(() => restoreField(instance))
  })
}

/** `checked` e `value` são do estado: valem mesmo depois de o usuário mexer no campo. */
function setFormValues({ dom, node: { props } }) {
  if (props.checked !== undefined && dom.checked !== Boolean(props.checked)) dom.checked = Boolean(props.checked)
  if (props.value === undefined) return
  const value = String(props.value ?? '')
  // Em campos numéricos, “05” e “5” são o mesmo valor: não reescreve no meio da digitação.
  const same = dom.type === 'number' && dom.value !== '' ? Number(dom.value) === Number(value) : dom.value === value
  if (!same) dom.value = value
}

/** Se o estado não aceitou a mudança, o campo (e o resto do grupo de opções) volta ao valor dele. */
function restoreField(instance) {
  if (instance.removed) return
  const { dom } = instance
  const group = dom.type === 'radio' && dom.name ? document.getElementsByName(dom.name) : [dom]
  for (const element of group) {
    const member = instances.get(element)
    if (member) setFormValues(member)
  }
}
