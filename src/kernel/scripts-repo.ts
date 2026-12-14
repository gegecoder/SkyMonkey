import { getDb } from './db'
import { parseMetadata } from '../shared/metadata'
import { SCHEMA_VERSION, isTrashExpired } from '../shared/trash'
import { diffLines } from '../shared/diff'
import { classifyChange } from '../shared/versions'
import { compatReport, detectUndeclaredDomains, permissionRisks } from '../shared/compat'
import type { InstallPreview, ScriptMeta, ScriptRecord, ScriptVersion } from '../shared/types'
import { clearValues } from './values'

export const HISTORY_LIMIT = 10

export const DEMO_SOURCE = `// ==UserScript==
// @name         SkyMonkey Firework Demo
// @namespace    skymonkey.demo
// @version      1.0.0
// @description  SkyMonkey Firework Demo
// @author       SkyMonkey
// @match        *://*/*
// @grant        GM_addStyle
// @grant        GM_addElement
// @run-at       document-idle
// ==/UserScript==

(function() {
    'use strict';

    GM_addStyle(\`
      .sk-demo-fab {
        position: fixed; right: 18px; bottom: 18px; z-index: 2147483645;
        display: flex; align-items: center; gap: 8px;
        padding: 9px 14px; border-radius: 999px;
        background: #161226; color: #F5F2FF;
        border: 1px solid #2C2444; cursor: pointer;
        box-shadow: 0 8px 24px rgba(0,0,0,.45);
        font: 500 12px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif;
        opacity: 0; transform: translateY(8px);
        transition: opacity .24s ease, transform .24s ease;
      }
      .sk-demo-fab.sk-in { opacity: 1; transform: none; }
      .sk-demo-fab:hover { border-color: #FF6B2C; }
      .sk-demo-fab i {
        width: 8px; height: 8px; border-radius: 50%;
        background: #FF6B2C; box-shadow: 0 0 8px #FF6B2C;
        font-style: normal;
      }
      .sk-demo-card {
        position: fixed; right: 18px; bottom: 66px; z-index: 2147483645;
        display: none; flex-direction: column; gap: 6px;
        width: 220px; padding: 12px 14px; border-radius: 14px;
        background: #161226; color: #F5F2FF;
        border: 1px solid #2C2444;
        box-shadow: 0 12px 32px rgba(0,0,0,.5);
        font: 400 12px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
      }
      .sk-demo-card.show { display: flex; }
      .sk-demo-card strong { font-size: 13px; }
      .sk-demo-card span { color: #B9B1D6; }
      .sk-fire-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        margin-top: 8px;
      }
      .sk-demo-fire {
        padding: 7px 8px; border-radius: 10px;
        background: #FF6B2C; color: #17110A; border: 0; cursor: pointer;
        font: 600 12px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif;
      }
      .sk-demo-fire.heart { background: #ff4d79; color:#fff; }
      .sk-demo-fire.circle { background: #42a5f5; color:#fff; }
      .sk-demo-fire.star { background: #ffd54f; color:#222; }
      .sk-demo-fire:active { transform: scale(.97); }
      .sk-auto-switch{
        display:flex;align-items:center;gap:6px;margin-top:6px;padding:4px 2px;
      }
      .sk-auto-switch input[type="checkbox"]{width:16px;height:16px;cursor:pointer}
      .sk-speed-wrap{
        display:flex;align-items:center;gap:6px;margin-top:4px;padding:4px 2px;
      }
      .sk-speed-wrap input[type="range"]{flex:1}

      #sk-fire-canvas {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 2147483644;
      }
    \`);

    const canvas = GM_addElement(document.body, 'canvas', { id: 'sk-fire-canvas' });
    const ctx = canvas.getContext('2d');
    let w, h;
    const MAX_PARTICLE = 600;
    let particles = [];
    let autoFire = false;
    let autoTimer = null;
    let autoInterval = 800;
    const fireTypeList = ['rocket','circle','heart','star'];

    function resize() {
        w = canvas.width = window.innerWidth;
        h = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    class Particle {
        constructor(opt) {
            this.x = opt.x;
            this.y = opt.y;
            this.vx = opt.vx;
            this.vy = opt.vy;
            this.color = opt.color;
            this.life = opt.life;
            this.maxLife = opt.life;
            this.size = opt.size;
            this.type = opt.type || 'normal';
            this.targetY = opt.targetY ?? null;
            this.boomFn = opt.boomFn ?? null;
        }
        update() {
            this.x += this.vx;
            this.y += this.vy;
            this.life--;

            if (this.type === 'rocket') {
                this.vx += (Math.random() - 0.5) * 0.08;
                if (particles.length < MAX_PARTICLE) {
                    particles.push(new Particle({
                        x: this.x,
                        y: this.y,
                        vx: (Math.random() - 0.5) * 0.3,
                        vy: Math.random() * 0.4,
                        color: this.color,
                        life: 22,
                        size: 1.8,
                        type: 'tail'
                    }))
                }
                if (this.y <= this.targetY) {
                    if (this.boomFn) this.boomFn(this.x, this.y);
                    this.life = 0;
                }
            } else {
                this.vy += 0.08;
            }
        }
        draw() {
            const alpha = Math.max(0, this.life / this.maxLife);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size * alpha, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    function boomRocket(x, y) {
        for (let i = 0; i < 80; i++) {
            const ang = Math.PI * 2 * Math.random();
            const spd = 1.8 + Math.random() * 3.5;
            pushParticle({
                x, y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                color: '#ff7722',
                life: 45 + Math.random() * 20,
                size: 2.8
            })
        }
    }
    function boomCircle(x, y) {
        const count = 72;
        for (let i = 0; i < count; i++) {
            const ang = (Math.PI * 2 / count) * i;
            const spd = 2.2 + Math.random() * 2;
            pushParticle({
                x, y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                color: '#42a5f5',
                life: 55,
                size: 2.6
            })
        }
    }
    function boomHeart(x, y) {
        for (let t = 0; t < 360; t += 3) {
            const rad = t * Math.PI / 180;
            const hx = 16 * Math.pow(Math.sin(rad), 3);
            const hy = -(13 * Math.cos(rad) - 5 * Math.cos(2*rad) - 2 * Math.cos(3*rad) - Math.cos(4*rad));
            const sp = 2.4 + Math.random() * 1.8;
            pushParticle({
                x, y,
                vx: hx * 0.11 * sp,
                vy: hy * 0.11 * sp,
                color: '#ff4d79',
                life: 62,
                size: 2.5
            })
        }
    }
    function boomStar(x, y) {
        const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
        dirs.forEach(([dx, dy])=>{
            for(let i=0;i<22;i++){
                const s = 1.2 + i*0.35;
                pushParticle({
                    x, y,
                    vx: dx*s + (Math.random()-0.5)*0.6,
                    vy: dy*s + (Math.random()-0.5)*0.6,
                    color: '#ffd54f',
                    life: 50,
                    size: 2.6
                })
            }
        })
    }

    function pushParticle(opt) {
        if (particles.length >= MAX_PARTICLE) return;
        particles.push(new Particle(opt));
    }

    function launch(boomFn, rocketColor='#ffaa33') {
        const startX = w * 0.5 + (Math.random() * w * 0.24 - w * 0.12);
        const targetY = h * 0.18 + Math.random() * h * 0.22;
        pushParticle({
            x: startX,
            y: h,
            vx: (Math.random() - 0.5) * 0.4,
            vy: -9.5,
            color: rocketColor,
            life: 999,
            size: 3,
            type: 'rocket',
            targetY,
            boomFn
        })
    }

    const fireMap = {
        rocket: ()=>launch(boomRocket, '#ffaa33'),
        circle: ()=>launch(boomCircle, '#63b4f7'),
        heart: ()=>launch(boomHeart, '#ff6688'),
        star: ()=>launch(boomStar, '#ffe070'),
    };

    function resetAutoTimer(){
        clearInterval(autoTimer);
        autoTimer = null;
        if(autoFire){
            autoTimer = setInterval(()=>{
                const rndType = fireTypeList[Math.floor(Math.random()*fireTypeList.length)];
                fireMap[rndType]();
            }, autoInterval);
        }
    }
    function setAutoFire(flag){
        autoFire = flag;
        resetAutoTimer();
    }

    const fab = GM_addElement(document.body, 'button', { class: 'sk-demo-fab', type: 'button', 'aria-label': 'Firework Panel' })
    fab.innerHTML = '<i></i><span>Firework Panel</span>'

    const card = GM_addElement(document.body, 'div', { class: 'sk-demo-card' })
    card.innerHTML = \`
<strong>Firework Panel</strong>
<span>Click buttons to launch</span>
<div class="sk-fire-row">
</div>
<div class="sk-auto-switch">
<input type="checkbox" id="sk-auto-check">
<label for="sk-auto-check">Auto Launch</label>
</div>
<div class="sk-speed-wrap">
<label>Speed:</label>
<input type="range" id="sk-speed-slider" min="200" max="2000" value="800">
<span id="sk-speed-text">800ms</span>
</div>
\`
    const rowWrap = card.querySelector('.sk-fire-row')
    const autoCheck = card.querySelector('#sk-auto-check')
    const speedSlider = card.querySelector('#sk-speed-slider')
    const speedText = card.querySelector('#sk-speed-text')

    autoCheck.checked = false;
    autoCheck.onchange = ()=>setAutoFire(autoCheck.checked);

    speedSlider.oninput = ()=>{
        autoInterval = Number(speedSlider.value);
        speedText.textContent = autoInterval + 'ms';
        resetAutoTimer();
    }

    const fireList = [
        { label: 'Skyrocket', type: 'rocket', cls: '' },
        { label: 'Circle', type: 'circle', cls: 'circle' },
        { label: 'Heart', type: 'heart', cls: 'heart' },
        { label: 'Star', type: 'star', cls: 'star' },
    ]

    fireList.forEach(item => {
        const btn = GM_addElement(rowWrap, 'button', {
            class: \`sk-demo-fire \${item.cls}\`,
            type: 'button'
        })
        btn.textContent = item.label
        btn.onclick = () => {
            fireMap[item.type]?.();
        }
    })

    fab.onclick = () => card.classList.toggle('show')
    requestAnimationFrame(() => fab.classList.add('sk-in'))

    function loop() {
        ctx.clearRect(0,0,w,h);
        for(let i = particles.length - 1; i >=0; i--){
            const p = particles[i];
            p.update();
            p.draw();
            if(p.life <= 0){
                particles.splice(i,1);
            }
        }
        requestAnimationFrame(loop);
    }
    loop();

})();
`

function newUuid(): string {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  return `sk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

function metaKey(record: Pick<ScriptRecord, 'meta'>): string {
  return `${record.meta.namespace ?? ''}\u0000${record.meta.name}`
}

export async function listScripts(options: { includeDeleted?: boolean } = {}): Promise<ScriptRecord[]> {
  const db = await getDb()
  const all = await db.getAll('scripts')
  const filtered = options.includeDeleted ? all : all.filter((s) => !s.deletedAt)
  return filtered.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
}

export async function getScript(uuid: string): Promise<ScriptRecord | undefined> {
  const db = await getDb()
  return db.get('scripts', uuid)
}

export async function putScript(record: ScriptRecord): Promise<void> {
  const db = await getDb()
  await db.put('scripts', record)
}

async function nextOrder(): Promise<number> {
  const all = await listScripts({ includeDeleted: true })
  return all.reduce((max, s) => Math.max(max, s.order), 0) + 1
}

export interface ImportResult {
  record: ScriptRecord
  mode: 'created' | 'updated'
}

export interface ImportOptions {
  sourceUrl?: string
  enabled?: boolean
  order?: number
  /** 优先按 uuid 命中同一脚本（同步场景，避免改名后产生重复记录） */
  uuid?: string
}

function pushHistory(record: ScriptRecord, limit = HISTORY_LIMIT): ScriptVersion[] {
  const entry: ScriptVersion = {
    source: record.source,
    version: record.meta.version,
    at: record.updatedAt,
  }
  return [...(record.history ?? []), entry].slice(-limit)
}

function uniqLower(list: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of list) {
    const key = String(item).trim().toLowerCase()
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(String(item).trim())
  }
  return out
}

/** 强制新建脚本：不按 @name/@namespace 去重，允许同名脚本并存 */
export async function createScript(source: string, options: ImportOptions = {}): Promise<ScriptRecord> {
  const meta = parseMetadata(source)
  const now = Date.now()
  const record: ScriptRecord = {
    uuid: newUuid(),
    meta,
    source,
    enabled: options.enabled ?? true,
    order: options.order ?? (await nextOrder()),
    createdAt: now,
    updatedAt: now,
    sourceUrl: options.sourceUrl,
    schemaVersion: SCHEMA_VERSION,
  }
  await putScript(record)
  return record
}

/** 安装 / 更新脚本：同名同命名空间视为同一脚本的新版本 */
export async function importScript(source: string, options: ImportOptions = {}): Promise<ImportResult> {
  const meta = parseMetadata(source)
  const all = await listScripts({ includeDeleted: true })
  const key = metaKey({ meta })
  const existing =
    (options.uuid ? all.find((s) => s.uuid === options.uuid && !s.deletedAt) : undefined) ??
    all.find((s) => metaKey(s) === key && !s.deletedAt)
  const now = Date.now()

  if (existing) {
    const record: ScriptRecord = {
      ...existing,
      meta,
      source,
      sourceUrl: options.sourceUrl ?? existing.sourceUrl,
      enabled: options.enabled ?? existing.enabled,
      order: options.order ?? existing.order,
      updatedAt: now,
      lastError: undefined,
      history: source !== existing.source ? pushHistory(existing) : existing.history,
    }
    await putScript(record)
    return { record, mode: 'updated' }
  }

  const record = await createScript(source, options)
  return { record, mode: 'created' }
}

/** 解析待安装源码，返回与已安装版本的差异与风险预览 */
export async function inspectSource(source: string): Promise<InstallPreview> {
  const meta = parseMetadata(source)
  const all = await listScripts({ includeDeleted: true })
  const existing = all.find((s) => metaKey(s) === metaKey({ meta }) && !s.deletedAt)

  let change: InstallPreview['change'] = 'install'
  let diff: InstallPreview['diff'] = { lines: [], added: 0, removed: 0, truncated: false }
  const addedGrants: string[] = []
  const removedGrants: string[] = []
  const addedConnects: string[] = []
  const addedMatches: string[] = []

  if (existing) {
    change = classifyChange(meta.version, existing.meta.version)
    diff = diffLines(existing.source, source)
    const oldGrants = new Set(existing.meta.grants.map((g) => g.toLowerCase()))
    const newGrants = new Set(meta.grants.map((g) => g.toLowerCase()))
    for (const grant of meta.grants) if (!oldGrants.has(grant.toLowerCase())) addedGrants.push(grant)
    for (const grant of existing.meta.grants) if (!newGrants.has(grant.toLowerCase())) removedGrants.push(grant)
    const oldConnects = new Set(existing.meta.connects.map((c) => c.toLowerCase()))
    for (const connect of meta.connects) if (!oldConnects.has(connect.toLowerCase())) addedConnects.push(connect)
    const oldMatches = new Set([...existing.meta.matches, ...existing.meta.includes])
    for (const match of [...meta.matches, ...meta.includes]) if (!oldMatches.has(match)) addedMatches.push(match)
  }

  return {
    source,
    meta,
    existing: existing
      ? {
          uuid: existing.uuid,
          name: existing.meta.name,
          version: existing.meta.version,
          updatedAt: existing.updatedAt,
        }
      : undefined,
    change,
    diff,
    addedGrants: uniqLower(addedGrants),
    removedGrants: uniqLower(removedGrants),
    addedConnects: uniqLower(addedConnects),
    addedMatches: uniqLower(addedMatches),
    risks: permissionRisks(meta),
    compat: compatReport(meta),
    undeclaredConnect: detectUndeclaredDomains(source, meta),
  }
}

export interface InstallOptions extends ImportOptions {
  force?: boolean
}

/** 安装确认页确认后落库；返回安装类型便于提示 */
export async function installSource(
  source: string,
  options: InstallOptions = {},
): Promise<ImportResult & { change: InstallPreview['change'] }> {
  const preview = await inspectSource(source)
  const result = await importScript(source, {
    sourceUrl: options.sourceUrl,
    enabled: options.enabled,
    order: options.order,
  })
  void options.force
  return { ...result, change: preview.change }
}

/** 控制台保存脚本：uuid 为空则新建 */
export async function saveScriptSource(
  uuid: string | null,
  source: string,
  options: { skipCache?: boolean } = {},
): Promise<ScriptRecord> {
  if (!uuid) {
    return createScript(source, { enabled: false })
  }
  const existing = await getScript(uuid)
  if (!existing) throw new Error('脚本不存在')
  const record: ScriptRecord = {
    ...existing,
    meta: parseMetadata(source),
    source,
    skipCache: options.skipCache ?? existing.skipCache,
    updatedAt: Date.now(),
    lastError: undefined,
    history: source !== existing.source ? pushHistory(existing) : existing.history,
  }
  await putScript(record)
  return record
}

export async function setEnabled(uuid: string, enabled: boolean): Promise<ScriptRecord> {
  const existing = await getScript(uuid)
  if (!existing) throw new Error('脚本不存在')
  const record: ScriptRecord = { ...existing, enabled, updatedAt: Date.now() }
  await putScript(record)
  return record
}

export async function setOrder(uuid: string, order: number): Promise<ScriptRecord> {
  const existing = await getScript(uuid)
  if (!existing) throw new Error('脚本不存在')
  const record: ScriptRecord = { ...existing, order: Number(order) || 0, updatedAt: Date.now() }
  await putScript(record)
  return record
}

/** 设置脚本标签（去重、去空白），并同步回写源码头部 */
export async function setTags(uuid: string, tags: string[]): Promise<ScriptRecord> {
  const existing = await getScript(uuid)
  if (!existing) throw new Error('脚本不存在')
  const next = uniqLower(tags).slice(0, 30)
  const raw = { ...existing.meta.raw }
  if (next.length > 0) raw['tag'] = next
  else delete raw['tag']
  const source = replaceHeader(existing.source, serializeHeader({ ...existing.meta, raw }))
  const record: ScriptRecord = {
    ...existing,
    source,
    meta: parseMetadata(source),
    updatedAt: Date.now(),
  }
  await putScript(record)
  return record
}

export interface ScriptMetaPatch {
  name?: string
  version?: string
  description?: string
  author?: string
  icon?: string
  matches?: string[]
  grants?: string[]
  connects?: string[]
  tags?: string[]
  runAt?: string
}

function replaceHeader(source: string, header: string): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  let start = -1
  let end = -1
  for (let i = 0; i < lines.length; i++) {
    if (start < 0 && /^\/\/\s*==UserScript==\s*$/i.test(lines[i].trim())) start = i
    if (start >= 0 && /^\/\/\s*==\/UserScript==\s*$/i.test(lines[i].trim())) {
      end = i
      break
    }
  }
  if (start < 0) return `${header}\n\n${source}`
  const body = end >= 0 ? lines.slice(end + 1).join('\n') : ''
  return `${header}\n${body}`
}

function serializeHeader(meta: ScriptMeta): string {
  const lines: string[] = ['// ==UserScript==']
  for (const [key, values] of Object.entries(meta.raw)) {
    for (const value of values) lines.push(`// @${key}${value ? ` ${value}` : ''}`)
  }
  lines.push('// ==/UserScript==')
  return lines.join('\n')
}

/** 表单式元数据修改：同步回写源码头部，保证代码与表单一致 */
export async function updateScriptMeta(uuid: string, patch: ScriptMetaPatch): Promise<ScriptRecord> {
  const existing = await getScript(uuid)
  if (!existing) throw new Error('脚本不存在')
  const raw: Record<string, string[]> = { ...existing.meta.raw }
  const setScalar = (key: string, value: string | undefined): void => {
    if (value === undefined) return
    if (value.trim() === '') delete raw[key]
    else raw[key] = [value.trim()]
  }
  const setArray = (key: string, values: string[] | undefined): void => {
    if (values === undefined) return
    const cleaned = values.map((v) => v.trim()).filter(Boolean)
    if (cleaned.length === 0) delete raw[key]
    else raw[key] = cleaned
  }

  setScalar('name', patch.name)
  setScalar('version', patch.version)
  setScalar('description', patch.description)
  setScalar('author', patch.author)
  setScalar('icon', patch.icon)
  setScalar('run-at', patch.runAt)
  setArray('match', patch.matches)
  setArray('grant', patch.grants)
  setArray('connect', patch.connects)
  setArray('tag', patch.tags)

  const nextHeader = serializeHeader({ ...existing.meta, raw })
  const source = replaceHeader(existing.source, nextHeader)
  const record: ScriptRecord = {
    ...existing,
    source,
    meta: parseMetadata(source),
    updatedAt: Date.now(),
    history: pushHistory(existing),
  }
  await putScript(record)
  return record
}

export type BatchAction = 'enable' | 'disable' | 'remove' | 'addTag' | 'removeTag'

export async function batchOperate(
  uuids: string[],
  action: BatchAction,
  payload: { tags?: string[] } = {},
): Promise<number> {
  let count = 0
  for (const uuid of uuids) {
    const record = await getScript(uuid)
    if (!record) continue
    if (action === 'enable') {
      await setEnabled(uuid, true)
    } else if (action === 'disable') {
      await setEnabled(uuid, false)
    } else if (action === 'remove') {
      await removeScript(uuid)
    } else if (action === 'addTag') {
      const tags = payload.tags ?? []
      await setTags(uuid, [...record.meta.tags, ...tags])
    } else if (action === 'removeTag') {
      const drop = new Set((payload.tags ?? []).map((t) => t.toLowerCase()))
      await setTags(
        uuid,
        record.meta.tags.filter((tag) => !drop.has(tag.toLowerCase())),
      )
    }
    count++
  }
  return count
}

/** 用历史版本覆盖当前源码，当前内容进入历史 */
export async function restoreVersion(uuid: string, index: number): Promise<ScriptRecord> {
  const existing = await getScript(uuid)
  if (!existing) throw new Error('脚本不存在')
  const version = existing.history?.[index]
  if (!version) throw new Error('历史版本不存在')
  const record: ScriptRecord = {
    ...existing,
    source: version.source,
    meta: parseMetadata(version.source),
    updatedAt: Date.now(),
    lastError: undefined,
    history: pushHistory(existing),
  }
  await putScript(record)
  return record
}

export async function removeScript(uuid: string): Promise<void> {
  const existing = await getScript(uuid)
  if (!existing) return
  await putScript({ ...existing, enabled: false, deletedAt: Date.now(), updatedAt: Date.now() })
}

export async function restoreScript(uuid: string): Promise<ScriptRecord | undefined> {
  const existing = await getScript(uuid)
  if (!existing) return undefined
  const record: ScriptRecord = { ...existing, deletedAt: undefined, updatedAt: Date.now() }
  await putScript(record)
  return record
}

export async function purgeScript(uuid: string): Promise<void> {
  const db = await getDb()
  await db.delete('scripts', uuid)
}

/** 清理超过保留期的回收站脚本（含其存储值）；0 表示永久保留 */
export async function purgeExpiredTrash(retentionDays: number, now = Date.now()): Promise<number> {
  if (!Number.isFinite(retentionDays) || retentionDays <= 0) return 0
  const all = await listScripts({ includeDeleted: true })
  let removed = 0
  for (const record of all) {
    if (!isTrashExpired(record.deletedAt, now, retentionDays)) continue
    await purgeScript(record.uuid)
    await clearValues(record.uuid)
    removed++
  }
  return removed
}

export async function recordRunState(uuid: string, error?: string): Promise<void> {
  const existing = await getScript(uuid)
  if (!existing) return
  await putScript({
    ...existing,
    lastRunAt: Date.now(),
    lastError: error,
  })
}

/** 首次安装时写入一个默认禁用的示例脚本；未编辑过的旧示例会自动升级 */
export async function ensureDemoScript(): Promise<void> {
  const all = await listScripts({ includeDeleted: true })
  const demo = all.find((item) => item.meta.namespace === 'skymonkey.demo' && !item.deletedAt)
  if (demo) {
    // 旧版示例会被自动替换为当前版本（通过新版画布标记识别）
    const legacy = !demo.source.includes('sk-fire-canvas')
    if (legacy) {
      await putScript({
        ...demo,
        source: DEMO_SOURCE,
        meta: parseMetadata(DEMO_SOURCE),
        updatedAt: Date.now(),
      })
    }
    return
  }
  if (all.length > 0) return
  const meta = parseMetadata(DEMO_SOURCE)
  const now = Date.now()
  await putScript({
    uuid: newUuid(),
    meta,
    source: DEMO_SOURCE,
    enabled: false,
    order: 1,
    createdAt: now,
    updatedAt: now,
    schemaVersion: SCHEMA_VERSION,
  })
}

export function templateSource(name = '新建脚本', match = ''): string {
  return `// ==UserScript==
// @name         ${name}
// @namespace    skymonkey.user
// @version      1.0.0
// @description  在这里写下脚本用途
// @match        ${match}
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict'
  console.log('[SkyMonkey] ${name} 已运行')
})()
`
}
